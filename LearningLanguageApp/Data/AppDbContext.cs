using LearningLanguageApp.Entities;
using Microsoft.EntityFrameworkCore;
using System.Reflection.Emit;

namespace LearningLanguageApp.Data

{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base (options) 
        { 
        }

        public DbSet<User> Users { get; set; }

        public DbSet<Entities.Task> Tasks { get; set; }

        public DbSet<Progress> Progresses { get; set; }

        public DbSet<Lesson> Lessons { get; set; }

        public DbSet<Language> Languages { get; set; }

        public DbSet<ChatMessage> ChatMessages {  get; set; }

        public DbSet<UserLessonProgress> UserLessons { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<UserLessonProgress>()
                .HasIndex(x => new { x.UserId, x.LessonId })
                .IsUnique();
        }
    }
}
