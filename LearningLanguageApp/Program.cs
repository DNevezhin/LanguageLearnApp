using LearningLanguageApp.Data;
using LearningLanguageApp.Models;
using LearningLanguageApp.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();

builder.Services.AddOpenApi();

builder.Services.AddSingleton<OllamaSharp.OllamaApiClient>(a =>
    new OllamaSharp.OllamaApiClient(
        new Uri("http://localhost:11434"),
        "qwen2.5-coder:14b"));

builder.Services.AddScoped<IAiService, OllamaAiService>();
builder.Services.AddScoped<ILessonService, LessonService>();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

var jwtSettings = builder.Configuration.GetSection("JwtSettings");
var secretKey = jwtSettings["SecretKey"];

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings["Issuer"],
        ValidAudience = jwtSettings["Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey!)),
    };
});



var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "API v1");
    });
}


using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    var options = new System.Text.Json.JsonSerializerOptions
    {
        PropertyNameCaseInsensitive = true
    };

    var files = new[]
    {
        ("SeedData/csharp_lessons.json", "C#"),
        ("SeedData/python_lessons.json", "Python"),
        ("SeedData/cpp_lessons.json", "C++")
    };
    foreach (var (filePath, languageName) in files)
    {
        var json = await File.ReadAllTextAsync(filePath);
        var lessons = System.Text.Json.JsonSerializer
            .Deserialize<List<SeedLessonDto>>(json, options);

        if (lessons == null)
            continue;

        var language = await context.Languages
            .FirstOrDefaultAsync(x => x.Name == languageName);

        if (language == null)
        {
            language = new LearningLanguageApp.Entities.Language
            {
                Id = Guid.NewGuid(),
                Name = languageName
            };

            context.Languages.Add(language);
            await context.SaveChangesAsync();
        }

        foreach (var item in lessons)
        {
            var lesson = await context.Lessons
                .Include(x => x.Tasks)
                .FirstOrDefaultAsync(x =>
                    x.Title == item.Title &&
                    x.LanguageId == language.Id);

            if (lesson == null)
            {
                lesson = new LearningLanguageApp.Entities.Lesson
                {
                    Id = Guid.NewGuid(),
                    Title = item.Title,
                    Theory = item.Theory,
                    LanguageId = language.Id
                };

                context.Lessons.Add(lesson);
            }
            else
            {
                lesson.Theory = item.Theory;
            }

            foreach (var taskItem in item.Tasks)
            {
                var taskExists = lesson.Tasks.Any(x =>
                    x.Description == taskItem.Description);

                if (!taskExists)
                {
                    var task = new LearningLanguageApp.Entities.Task
                    {
                        Id = Guid.NewGuid(),
                        Description = taskItem.Description,
                        LessonId = lesson.Id
                    };

                    context.Tasks.Add(task);
                }
            }
        }

        await context.SaveChangesAsync();
    }
}

app.UseDefaultFiles();

app.UseStaticFiles();

app.UseHttpsRedirection();

app.UseAuthentication();

app.UseAuthorization();

app.MapControllers();

app.Run();
//мой id который я зарегестрировал для [Authorize] - 01a16eee-6666-7196-a555-16648e1cbff9