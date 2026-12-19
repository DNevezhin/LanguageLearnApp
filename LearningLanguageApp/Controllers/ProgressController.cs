using LearningLanguageApp.Data;
using LearningLanguageApp.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using LearningLanguageApp.Entities;

namespace LearningLanguageApp.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ProgressController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ProgressController(AppDbContext context)
        {
            _context = context;
        }

        [HttpPost("solve")]
        public async Task<IActionResult> SolveTask(SolveTaskDto dto)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString))
            {
                return Unauthorized();
            }
            var userId=Guid.Parse(userIdString);
            var taskExists =await _context.Tasks.AnyAsync(i=>i.Id == dto.TaskId);
            if (!taskExists)
            {
                return NotFound("Задача не найдена");
            }
            var progress= await _context.Progresses.FirstOrDefaultAsync(u => u.UserId == userId && u.TaskId == dto.TaskId);

            if (progress == null)
            {
                progress = new Progress
                {   
                    UserId=userId,
                    TaskId=dto.TaskId, 
                    IsSolved= true,
                    SolutionCode= dto.SolutionCode
                };
                _context.Add(progress);
            }

            else
            {
                progress.SolutionCode = dto.SolutionCode;
                progress.IsSolved= true;
            }

            await _context.SaveChangesAsync();
            return Ok("Решение успешно сохранено");

        }

        [HttpPost("complete-lesson")]
        public async Task<IActionResult> CompleteLesson(CompleteLessonDto dto)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString))
            {
                return Unauthorized();
            }
            var userId = Guid.Parse(userIdString);
            var lessonExists = await _context.Lessons.AnyAsync(i => i.Id == dto.LessonId);
            if (!lessonExists)
            {
                return NotFound("Урок не найден");
            }
            var lessonProggres = await _context.UserLessons
                .FirstOrDefaultAsync(u => u.UserId == userId && u.LessonId == dto.LessonId);

            if (lessonProggres != null)
            {
                return Ok("Урок уже завершён");
            }

            lessonProggres = new UserLessonProgress
            {
                UserId = userId,
                LessonId = dto.LessonId,
                CompletedAt = DateTime.UtcNow,
            };
            _context.Add(lessonProggres);

            await _context.SaveChangesAsync();

            return Ok("Урок успешно завершён");
        }

        [HttpGet("lessons")]
        public async Task<IActionResult> GetCompletedLessons()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString))
            {
                return Unauthorized();
            }
            var userId = Guid.Parse(userIdString);
            var lessons = await _context.UserLessons
                .Where(u => u.UserId == userId)
                .Select(u => new
                {
                    u.LessonId,
                    u.CompletedAt
                })
                .ToListAsync();
            return Ok(lessons);
        }

    }
}
