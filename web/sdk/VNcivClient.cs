// VNciv Data Platform for .NET and native Unity apps. Reuse the caller's HttpClient.
using System;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;

public sealed class VNcivClient
{
    private readonly HttpClient http;
    private readonly string root;
    private readonly string key;

    public VNcivClient(HttpClient http, string baseUrl = "https://vnciv.orangecloud.vn/api/v1", string apiKey = null)
    {
        if (http == null) throw new ArgumentNullException(nameof(http));
        this.http = http;
        key = apiKey;
        root = baseUrl.TrimEnd('/');
    }

    private static string ProvincePath(string code)
    {
        if (code == null || code.Length != 2 || code[0] < '0' || code[0] > '9' || code[1] < '0' || code[1] > '9')
            throw new ArgumentException("Use a two-digit province code.", nameof(code));
        return "/provinces/" + code;
    }

    private async Task<string> Get(string path, CancellationToken token)
    {
        using (var request = new HttpRequestMessage(HttpMethod.Get, root + path))
        {
            if (!string.IsNullOrEmpty(key))
                request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", key);
            using (var response = await http.SendAsync(request, token).ConfigureAwait(false))
            {
                response.EnsureSuccessStatusCode();
                return await response.Content.ReadAsStringAsync().ConfigureAwait(false);
            }
        }
    }

    public Task<string> FindProvincesAsync(string query = "", CancellationToken token = default(CancellationToken))
        => Get("/provinces?q=" + Uri.EscapeDataString(query), token);
    public Task<string> ProvinceAsync(string code, CancellationToken token = default(CancellationToken))
        => Get(ProvincePath(code), token);
    public Task<string> SnapshotAsync(CancellationToken token = default(CancellationToken))
        => Get("/provinces/snapshot", token);
    public Task<string> LandmarksAsync(string code, CancellationToken token = default(CancellationToken))
        => Get(ProvincePath(code) + "/landmarks", token);
    public Task<string> AnnualAsync(string code = "VN", int from = 2006, int to = 2026, CancellationToken token = default(CancellationToken))
        => Get("/annual?code=" + Uri.EscapeDataString(code) + "&from=" + from + "&to=" + to, token);
    public Task<string> HistoryAsync(string at = null, CancellationToken token = default(CancellationToken))
        => Get(at == null ? "/history" : "/history?at=" + Uri.EscapeDataString(at), token);
    public Task<string> NationalAsync(CancellationToken token = default(CancellationToken))
        => Get("/national", token);
    public Task<string> GameMapAsync(CancellationToken token = default(CancellationToken))
        => Get("/game-map", token);
    public Task<string> ProvinceGameAsync(string code, CancellationToken token = default(CancellationToken))
        => Get(ProvincePath(code) + "/game", token);
}
