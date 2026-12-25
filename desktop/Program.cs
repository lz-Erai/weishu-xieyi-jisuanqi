using System;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace WpcApp
{
    static class Program
    {
        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern bool SetProcessDPIAware();

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        static extern IntPtr SetThreadDpiAwarenessContext(IntPtr dpiContext);

        [STAThread]
        static void Main()
        {
            try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { }
            try { SetProcessDPIAware(); } catch { }
            // WebView2 的托管 DLL 也内嵌在 exe 里，运行时按需加载
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object s, ResolveEventArgs e)
            {
                string simple = new AssemblyName(e.Name).Name;
                if (simple == "Microsoft.Web.WebView2.Core") return Assembly.Load(ReadRes("WPC.core.dll"));
                if (simple == "Microsoft.Web.WebView2.WinForms") return Assembly.Load(ReadRes("WPC.winforms.dll"));
                return null;
            };
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += delegate(object s, System.Threading.ThreadExceptionEventArgs e) { Log(e.Exception); };
            AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e) { Log(e.ExceptionObject as Exception); };
            Application.Run(new MainForm());
        }

        public static string Root;

        public static byte[] ReadRes(string res)
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(res))
            {
                if (s == null) return null;
                using (MemoryStream ms = new MemoryStream())
                {
                    s.CopyTo(ms);
                    return ms.ToArray();
                }
            }
        }

        public static void Log(Exception ex)
        {
            try
            {
                if (ex == null) return;
                string p = Path.Combine(Root ?? Path.GetTempPath(), "error.log");
                File.AppendAllText(p, DateTime.Now.ToString("s") + " " + ex.ToString() + "\r\n");
            }
            catch { }
        }
    }

    public class MainForm : Form
    {
        WebView2 web;
        string webDir;
        string dataDir;

        public MainForm()
        {
            this.Text = "卫戍协议 · 终端推演";
            this.Width = 1500;
            this.Height = 960;
            this.MinimumSize = new Size(960, 640);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.WindowState = FormWindowState.Maximized;
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(10, 16, 15);
            try { this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            // 便携优先：数据放 exe 同目录的 WPCData；不可写时退回 LocalAppData
            string exeDir = Path.GetDirectoryName(Application.ExecutablePath);
            string root = Path.Combine(exeDir, "WPCData");
            try
            {
                Directory.CreateDirectory(root);
                string probe = Path.Combine(root, ".write-test");
                File.WriteAllText(probe, "ok");
                File.Delete(probe);
            }
            catch
            {
                root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WPC-Launcher");
                Directory.CreateDirectory(root);
            }
            Program.Root = root;
            webDir = Path.Combine(root, "www");
            dataDir = Path.Combine(root, "data");
            Directory.CreateDirectory(webDir);
            Directory.CreateDirectory(dataDir);

            Extract("WPC.start.html", "启动页.html");
            Extract("WPC.calc.html", "卫戍协议计算器.html");
            Extract("WPC.loader.dll", "WebView2Loader.dll");
            ExtractLobbyZip(webDir);

            web = new WebView2();
            web.Dock = DockStyle.Fill;
            this.Controls.Add(web);
            this.Load += async delegate { await StartWeb(); };
        }

        static void ExtractLobbyZip(string webDir)
        {
            string target = webDir;
            string lobby = Path.Combine(webDir, "lobby-assets");
            string marker = Path.Combine(lobby, "manifest-v113-support.txt");
            if (File.Exists(marker) && File.Exists(Path.Combine(lobby, "donate", "wechat-pay.jpg")) && Directory.Exists(Path.Combine(lobby, "walk")) && Directory.Exists(Path.Combine(lobby, "skins")) && Directory.Exists(Path.Combine(lobby, "art"))) return;
            Directory.CreateDirectory(lobby);
            try
            {
                using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("WPC.lobby.zip"))
                {
                    if (s == null) throw new Exception("缺少内嵌资源：WPC.lobby.zip");
                    using (ZipArchive zip = new ZipArchive(s, ZipArchiveMode.Read))
                    {
                        string rootFull = Path.GetFullPath(target) + Path.DirectorySeparatorChar;
                        foreach (ZipArchiveEntry entry in zip.Entries)
                        {
                            if (string.IsNullOrEmpty(entry.Name)) continue;
                            string full = Path.GetFullPath(Path.Combine(target, entry.FullName.Replace('/', Path.DirectorySeparatorChar)));
                            if (!full.StartsWith(rootFull, StringComparison.OrdinalIgnoreCase)) continue;
                            Directory.CreateDirectory(Path.GetDirectoryName(full));
                            using (Stream input = entry.Open())
                            using (FileStream output = new FileStream(full, FileMode.Create, FileAccess.Write))
                            {
                                input.CopyTo(output);
                            }
                        }
                    }
                }
                File.WriteAllText(marker, "ok");
            }
            catch (Exception ex) { Program.Log(ex); }
        }

        static void Extract(string res, string name)
        {
            string path = Path.Combine(Program.Root, "www", name);
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream s = asm.GetManifestResourceStream(res))
            {
                if (s == null) throw new Exception("缺少内嵌资源：" + res);
                using (FileStream fs = new FileStream(path, FileMode.Create, FileAccess.Write))
                {
                    s.CopyTo(fs);
                }
            }
        }

        async System.Threading.Tasks.Task StartWeb()
        {
            try
            {
                CoreWebView2Environment.SetLoaderDllFolderPath(webDir);
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, dataDir);
                await web.EnsureCoreWebView2Async(env);
                CoreWebView2 core = web.CoreWebView2;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = true;
                core.Settings.AreDevToolsEnabled = true;
                core.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs e)
                {
                    e.Handled = true;
                    core.Navigate(e.Uri);
                };
                core.DocumentTitleChanged += delegate
                {
                    string t = core.DocumentTitle;
                    if (!string.IsNullOrWhiteSpace(t)) this.Text = t;
                };
                string start = Path.Combine(webDir, "启动页.html");
                core.Navigate(new Uri(start).AbsoluteUri);
            }
            catch (Exception ex)
            {
                Program.Log(ex);
                MessageBox.Show("启动失败：" + ex.Message + "\n\n请确认系统已安装 Microsoft Edge WebView2 Runtime。",
                    "卫戍协议 · 终端推演", MessageBoxButtons.OK, MessageBoxIcon.Error);
                this.Close();
            }
        }
    }
}
