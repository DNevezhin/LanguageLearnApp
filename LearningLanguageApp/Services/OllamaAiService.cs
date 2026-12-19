using OllamaSharp;
using System.Text;
using OllamaSharp.Models.Chat;

namespace LearningLanguageApp.Services
{
    public class OllamaAiService: IAiService
    {
        private readonly OllamaApiClient _client;
        private readonly IWebHostEnvironment _environment;

        public OllamaAiService(OllamaApiClient client, IWebHostEnvironment environment)
        {
            _client = client;
            _environment = environment;
        }

        private async Task<string> LoadPromptAsync(string fileName)
        {
            var promptPath = Path.Combine(
                _environment.ContentRootPath,
                "Prompts",
                fileName);

            return await File.ReadAllTextAsync(promptPath);
        }
        private async Task<string> GetAiResponseAsync(List<Message> messages)
        {
            var request = new ChatRequest
            {
                Model = _client.SelectedModel,
                Messages = messages,
                Stream = true
            };

            var result = new StringBuilder();

            await foreach (var chunk in _client.ChatAsync(request))
            {
                result.Append(chunk?.Message?.Content);
            }

            return result.ToString();
        }

        public async Task<string> CheckCodeAsync(string code, string taskDescription)
        {
            var systemPrompt = await LoadPromptAsync("CodeReviewPrompt.md");

            var messages = new List<Message>
            {
                new Message(ChatRole.System, systemPrompt),
                new Message(ChatRole.User,$"Условие задачи:\n{taskDescription}\n\nКод пользователя:\n{code}")
            };

            return await GetAiResponseAsync(messages);
        }

        public async Task<string> SendMessageAsync(IReadOnlyList<Message> history)
        {
            var systemPrompt = await LoadPromptAsync("ChatPrompt.md");

            var messages = new List<Message>
            {

                 new Message(ChatRole.System, systemPrompt)
             };

            messages.AddRange(history);

            return await GetAiResponseAsync(messages);
        }
    }
}
