using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text;
using System.IO;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
        try
        {
            using var form = new Form { ShowInTaskbar = false, ClientSize = new Size(1600, 1000) };
            using var browser = new WebView2 { Dock = DockStyle.Fill };
            form.Controls.Add(browser);
            _ = form.Handle;
            _ = browser.Handle;
            using var context = new ApplicationContext();
            async void Read(object? sender, EventArgs e)
            {
                Application.Idle -= Read;
                try
                {
                    var requested = await Console.In.ReadLineAsync();
                    if (requested is null || !Uri.TryCreate(requested, UriKind.Absolute, out var uri)
                        || !Allowed(uri)) return;
                    string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "poe2-squad");
                    var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(root, "Visor"));
                    var options = env.CreateCoreWebView2ControllerOptions();
                    options.IsInPrivateModeEnabled = true;
                    await browser.EnsureCoreWebView2Async(env, options);
                    var web = browser.CoreWebView2;
                    web.Settings.AreHostObjectsAllowed = false;
                    web.Settings.IsWebMessageEnabled = false;
                    web.Settings.AreDefaultScriptDialogsEnabled = false;
                    web.Settings.AreDevToolsEnabled = false;
                    web.IsMuted = true;
                    web.PermissionRequested += (_, ev) => ev.State = CoreWebView2PermissionState.Deny;
                    web.NewWindowRequested += (_, ev) => ev.Handled = true;
                    web.DownloadStarting += (_, ev) => ev.Cancel = true;
                    web.NavigationStarting += (_, ev) => ev.Cancel = !Uri.TryCreate(ev.Uri, UriKind.Absolute, out var next)
                        || next != uri;
                    var loaded = new TaskCompletionSource<bool>();
                    web.NavigationCompleted += (_, ev) => loaded.TrySetResult(ev.IsSuccess);
                    web.Navigate(requested);
                    if (!await loaded.Task.WaitAsync(TimeSpan.FromSeconds(25))) return;
                    var script = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "lectura.js"));
                    for (int i = 0; i < 20; i++)
                    {
                        await Task.Delay(750);
                        if (new Uri(web.Source) != uri) return;
                        var result = await web.ExecuteScriptAsync(script);
                        if (result == "null") continue;
                        using var output = Console.OpenStandardOutput();
                        output.Write(Encoding.UTF8.GetBytes(result));
                        break;
                    }
                }
                catch { Environment.ExitCode = 1; } // Never log a private URL or page content.
                finally { context.ExitThread(); }
            }
            Application.Idle += Read;
            Application.Run(context);
        }
        catch { Environment.ExitCode = 1; }
    }

    static bool Allowed(Uri uri) => uri.Scheme == "https" && uri.Host == "poe.ninja" && uri.IsDefaultPort
        && uri.UserInfo == "" && (uri.AbsolutePath == "/poe2/builds/conquerorsofwraeclast"
            || uri.AbsolutePath.StartsWith("/poe2/builds/conquerorsofwraeclast/character/"));
}
