// XT5 Control · Escritorio para Windows (app nativa .NET Framework, sin Node ni VBS).
// Un solo .exe: se autoinstala en %LOCALAPPDATA%\Programs\XT5 Control, crea acceso directo
// en el menú Inicio, levanta el servidor local + sincronización Wi-Fi y abre el panel en el navegador.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace Xt5Control
{
    static class Program
    {
        const string AppName = "XT5 Control";
        const string AppVersion = "1.1.3";
        const int DefaultPort = 4174;
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };

        static int port = DefaultPort;
        static string host = "0.0.0.0";
        static string dataDir;
        static string tripsDir;
        static string configFile;
        static string token;
        static TcpListener listener;
        static volatile bool running = true;

        [STAThread]
        static void Main(string[] args)
        {
            try
            {
                var argSet = new HashSet<string>(args, StringComparer.OrdinalIgnoreCase);
                bool noOpen = argSet.Contains("--no-open");
                bool noInstall = argSet.Contains("--no-install");
                if (argSet.Contains("--uninstall"))
                {
                    UninstallShortcut();
                    return;
                }
                if (!noInstall && !IsInstalledCopy())
                {
                    if (InstallAndRelaunch(noOpen)) return;
                }

                string envPort = Environment.GetEnvironmentVariable("XT5_PORT");
                if (!string.IsNullOrEmpty(envPort)) int.TryParse(envPort, out port);
                if (port <= 0) port = DefaultPort;
                string envHost = Environment.GetEnvironmentVariable("XT5_HOST");
                if (!string.IsNullOrEmpty(envHost)) host = envHost;

                string baseDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "XT5 Control");
                dataDir = Environment.GetEnvironmentVariable("XT5_DATA_DIR");
                if (string.IsNullOrEmpty(dataDir)) dataDir = Path.Combine(baseDir, "datos");
                tripsDir = Path.Combine(dataDir, "viajes");
                configFile = Path.Combine(dataDir, "config.json");
                Directory.CreateDirectory(tripsDir);
                token = LoadOrCreateToken();

                bool created;
                using (var mutex = new Mutex(true, "XT5ControlDesktop_" + port, out created))
                {
                    if (!created)
                    {
                        if (!noOpen) OpenBrowser(Url());
                        return;
                    }
                    try
                    {
                        listener = new TcpListener(IPAddress.Any, port);
                        listener.Start();
                    }
                    catch (Exception ex)
                    {
                        MessageBox.Show("No se pudo iniciar el panel en el puerto " + port + ".\r\n" + ex.Message,
                            AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
                        return;
                    }
                    var serverThread = new Thread(AcceptLoop) { IsBackground = true };
                    serverThread.Start();
                    if (!noOpen) OpenBrowser(Url());

                    Application.EnableVisualStyles();
                    Application.SetCompatibleTextRenderingDefault(false);
                    var tray = BuildTray();
                    Application.Run(new ApplicationContext());
                    running = false;
                    try { listener.Stop(); } catch { }
                    tray.Visible = false;
                    tray.Dispose();
                }
            }
            catch (Exception ex)
            {
                try
                {
                    MessageBox.Show("XT5 Control no pudo iniciarse:\r\n" + ex.Message, AppName,
                        MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
                catch { }
            }
        }

        static string Url()
        {
            return "http://localhost:" + port.ToString(CultureInfo.InvariantCulture) + "/";
        }

        static string InstalledExe()
        {
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Programs", "XT5 Control", "Xt5Control.exe");
        }

        static bool IsInstalledCopy()
        {
            try
            {
                string current = Path.GetFullPath(Assembly.GetExecutingAssembly().Location);
                string installed = Path.GetFullPath(InstalledExe());
                return string.Equals(current, installed, StringComparison.OrdinalIgnoreCase);
            }
            catch { return false; }
        }

        static bool InstallAndRelaunch(bool noOpen)
        {
            try
            {
                string target = InstalledExe();
                string dir = Path.GetDirectoryName(target);
                Directory.CreateDirectory(dir);
                string current = Assembly.GetExecutingAssembly().Location;
                if (!string.Equals(Path.GetFullPath(current), Path.GetFullPath(target), StringComparison.OrdinalIgnoreCase))
                {
                    try { File.Copy(current, target, true); }
                    catch (IOException)
                    {
                        // Puede estar en uso por una instancia anterior; seguimos si ya existe.
                        if (!File.Exists(target)) throw;
                    }
                }
                CreateShortcut(target, dir);
                var psi = new ProcessStartInfo(target);
                psi.Arguments = noOpen ? "--no-install --no-open" : "--no-install";
                psi.UseShellExecute = true;
                Process.Start(psi);
                return true;
            }
            catch
            {
                return false; // Si no se puede instalar, sigue como portable.
            }
        }

        static string ShortcutPath()
        {
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "XT5 Control.lnk");
        }

        static void CreateShortcut(string target, string workingDir)
        {
            try
            {
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                if (shellType == null) return;
                object shell = Activator.CreateInstance(shellType);
                object lnk = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell,
                    new object[] { ShortcutPath() });
                Type lnkType = lnk.GetType();
                lnkType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, lnk, new object[] { target });
                lnkType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, lnk, new object[] { workingDir });
                lnkType.InvokeMember("Description", BindingFlags.SetProperty, null, lnk, new object[] { "XT5 Control · Panel de viajes" });
                lnkType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, lnk, new object[] { target + ",0" });
                lnkType.InvokeMember("Save", BindingFlags.InvokeMethod, null, lnk, null);
            }
            catch { }
        }

        static void UninstallShortcut()
        {
            try { if (File.Exists(ShortcutPath())) File.Delete(ShortcutPath()); } catch { }
            MessageBox.Show("Se quitó el acceso directo del menú Inicio.\r\nEl programa y tus datos siguen en tu carpeta de usuario.",
                AppName, MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        static NotifyIcon BuildTray()
        {
            var menu = new ContextMenuStrip();
            menu.Items.Add("Abrir panel", null, (s, e) => OpenBrowser(Url()));
            menu.Items.Add("Copiar código de sincronización", null, (s, e) =>
            {
                try { Clipboard.SetText(token); } catch { }
            });
            menu.Items.Add("Abrir carpeta de datos", null, (s, e) =>
            {
                try { Process.Start(dataDir); } catch { }
            });
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Salir", null, (s, e) =>
            {
                running = false;
                try { listener.Stop(); } catch { }
                Application.Exit();
            });
            var icon = new NotifyIcon
            {
                Icon = SystemIcons.Application,
                Text = "XT5 Control · Panel de escritorio",
                ContextMenuStrip = menu,
                Visible = true
            };
            icon.DoubleClick += (s, e) => OpenBrowser(Url());
            return icon;
        }

        static void OpenBrowser(string url)
        {
            try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { }
        }

        static string LoadOrCreateToken()
        {
            try
            {
                if (File.Exists(configFile))
                {
                    var cfg = Json.DeserializeObject(File.ReadAllText(configFile)) as Dictionary<string, object>;
                    if (cfg != null && cfg.ContainsKey("token") && cfg["token"] is string)
                    {
                        string saved = ((string)cfg["token"]).Trim();
                        if (saved.Length >= 4) return saved.ToUpperInvariant();
                    }
                }
            }
            catch { }
            var bytes = new byte[4];
            using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(bytes);
            string tok = BitConverter.ToString(bytes).Replace("-", "").Substring(0, 6);
            try
            {
                var cfg = new Dictionary<string, object>
                {
                    { "token", tok },
                    { "createdAt", NowMs() }
                };
                File.WriteAllText(configFile, Json.Serialize(cfg));
            }
            catch { }
            return tok;
        }

        static long NowMs()
        {
            return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;
        }

        // ------------------------------------------------------------------ HTTP

        static void AcceptLoop()
        {
            while (running)
            {
                try
                {
                    TcpClient client = listener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(delegate { Handle(client); });
                }
                catch (SocketException)
                {
                    if (!running) return;
                }
                catch (ObjectDisposedException) { return; }
                catch { }
            }
        }

        class Req
        {
            public string Method;
            public string Path;
            public Dictionary<string, string> Query;
            public Dictionary<string, string> Headers;
            public byte[] Body;
        }

        static void Handle(object state)
        {
            var client = (TcpClient)state;
            try
            {
                client.ReceiveTimeout = 15000;
                client.SendTimeout = 15000;
                using (client)
                using (var stream = client.GetStream())
                {
                    Req req = ReadRequest(stream);
                    if (req == null) return;
                    Route(stream, req);
                }
            }
            catch { }
        }

        static Req ReadRequest(NetworkStream stream)
        {
            var ms = new MemoryStream();
            var buf = new byte[1];
            int matched = 0;
            while (true)
            {
                int n = stream.Read(buf, 0, 1);
                if (n <= 0) return null;
                ms.WriteByte(buf[0]);
                if ((matched == 0 || matched == 2) && buf[0] == '\r') matched++;
                else if ((matched == 1 || matched == 3) && buf[0] == '\n') matched++;
                else matched = buf[0] == '\r' ? 1 : 0;
                if (matched == 4) break;
                if (ms.Length > 65536) return null;
            }
            string head = Encoding.UTF8.GetString(ms.ToArray());
            string[] lines = head.Split(new[] { "\r\n" }, StringSplitOptions.None);
            if (lines.Length == 0) return null;
            string[] start = lines[0].Split(' ');
            if (start.Length < 2) return null;
            var req = new Req
            {
                Method = start[0].ToUpperInvariant(),
                Headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase),
                Query = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            };
            for (int i = 1; i < lines.Length; i++)
            {
                int colon = lines[i].IndexOf(':');
                if (colon > 0) req.Headers[lines[i].Substring(0, colon).Trim()] = lines[i].Substring(colon + 1).Trim();
            }
            string target = start[1];
            int q = target.IndexOf('?');
            string rawPath = q >= 0 ? target.Substring(0, q) : target;
            string query = q >= 0 ? target.Substring(q + 1) : "";
            req.Path = Uri.UnescapeDataString(rawPath);
            foreach (string part in query.Split('&'))
            {
                if (part.Length == 0) continue;
                int eq = part.IndexOf('=');
                string k = eq >= 0 ? part.Substring(0, eq) : part;
                string v = eq >= 0 ? part.Substring(eq + 1) : "";
                req.Query[Uri.UnescapeDataString(k.Replace('+', ' '))] = Uri.UnescapeDataString(v.Replace('+', ' '));
            }
            int len = 0;
            string cl;
            if (req.Headers.TryGetValue("Content-Length", out cl)) int.TryParse(cl, out len);
            if (len > 0)
            {
                if (len > 16 * 1024 * 1024) return null;
                var body = new byte[len];
                int read = 0;
                while (read < len)
                {
                    int n = stream.Read(body, read, len - read);
                    if (n <= 0) break;
                    read += n;
                }
                req.Body = body;
            }
            else req.Body = new byte[0];
            return req;
        }

        static string HeaderValue(Req req, string name)
        {
            string v;
            return req.Headers.TryGetValue(name, out v) ? v : null;
        }

        static bool CheckToken(Req req)
        {
            string provided = HeaderValue(req, "X-Xt5-Token");
            if (string.IsNullOrEmpty(provided))
            {
                string qtok;
                req.Query.TryGetValue("token", out qtok);
                provided = qtok;
            }
            return !string.IsNullOrEmpty(provided) &&
                   string.Equals(provided.Trim(), token, StringComparison.OrdinalIgnoreCase);
        }

        static void Route(NetworkStream stream, Req req)
        {
            string method = req.Method;
            string p = req.Path;
            if (method == "OPTIONS")
            {
                WriteResponse(stream, 204, null, null, new byte[0]);
                return;
            }
            try
            {
                if (p == "/api/info" && method == "GET")
                {
                    var info = new Dictionary<string, object>
                    {
                        { "name", "XT5 Control · Escritorio" },
                        { "version", AppVersion },
                        { "token", token },
                        { "port", port },
                        { "addresses", LanAddresses() },
                        { "dataDir", dataDir }
                    };
                    WriteJson(stream, 200, info);
                    return;
                }
                if (p == "/api/trips" && method == "GET")
                {
                    WriteJson(stream, 200, new Dictionary<string, object> { { "trips", Summaries() } });
                    return;
                }
                if (p == "/api/trips" && method == "POST")
                {
                    if (!CheckToken(req)) { WriteJson(stream, 401, new Dictionary<string, object> { { "error", "Código de sincronización incorrecto" } }); return; }
                    object parsed;
                    try { parsed = Json.DeserializeObject(Encoding.UTF8.GetString(req.Body)); }
                    catch { WriteJson(stream, 400, new Dictionary<string, object> { { "error", "JSON inválido" } }); return; }
                    var trip = parsed as Dictionary<string, object>;
                    if (trip == null || !trip.ContainsKey("id")) { WriteJson(stream, 400, new Dictionary<string, object> { { "error", "Falta id del viaje" } }); return; }
                    double idNum;
                    try { idNum = Convert.ToDouble(trip["id"], CultureInfo.InvariantCulture); } catch { idNum = double.NaN; }
                    if (double.IsNaN(idNum) || double.IsInfinity(idNum) || idNum != Math.Floor(idNum)) { WriteJson(stream, 400, new Dictionary<string, object> { { "error", "Falta id del viaje" } }); return; }
                    long id = (long)idNum;
                    string file = "trip-" + id.ToString(CultureInfo.InvariantCulture) + ".json";
                    File.WriteAllText(Path.Combine(tripsDir, file), Encoding.UTF8.GetString(req.Body));
                    WriteJson(stream, 200, new Dictionary<string, object> { { "ok", true }, { "id", id }, { "file", file } });
                    return;
                }
                if (p == "/api/stats" && method == "GET")
                {
                    WriteJson(stream, 200, Stats());
                    return;
                }
                if (p.StartsWith("/api/trips/"))
                {
                    string rest = p.Substring("/api/trips/".Length);
                    bool export = rest.EndsWith("/export", StringComparison.OrdinalIgnoreCase);
                    string idPart = export ? rest.Substring(0, rest.Length - "/export".Length) : rest;
                    long id;
                    if (long.TryParse(idPart, NumberStyles.None, CultureInfo.InvariantCulture, out id))
                    {
                        string file = Path.Combine(tripsDir, "trip-" + id.ToString(CultureInfo.InvariantCulture) + ".json");
                        if (export && method == "GET")
                        {
                            var trip = ReadTrip(file);
                            if (trip == null) { WriteJson(stream, 404, new Dictionary<string, object> { { "error", "Viaje no encontrado" } }); return; }
                            string format = "gpx";
                            string fmt;
                            if (req.Query.TryGetValue("format", out fmt) && !string.IsNullOrEmpty(fmt)) format = fmt.ToLowerInvariant();
                            string routeName = Str(trip, "routeName") ?? ("viaje-" + id.ToString(CultureInfo.InvariantCulture));
                            string baseName = SafeSlug(routeName);
                            if (format == "csv")
                            {
                                byte[] csv = Encoding.UTF8.GetBytes(ToCsv(trip));
                                WriteResponse(stream, 200, "text/csv; charset=utf-8", "attachment; filename=\"" + baseName + ".csv\"", csv);
                            }
                            else
                            {
                                byte[] gpx = Encoding.UTF8.GetBytes(ToGpx(trip));
                                WriteResponse(stream, 200, "application/gpx+xml; charset=utf-8", "attachment; filename=\"" + baseName + ".gpx\"", gpx);
                            }
                            return;
                        }
                        if (!export && method == "GET")
                        {
                            var trip = ReadTrip(file);
                            if (trip == null) { WriteJson(stream, 404, new Dictionary<string, object> { { "error", "Viaje no encontrado" } }); return; }
                            WriteJson(stream, 200, new Dictionary<string, object> { { "trip", trip } });
                            return;
                        }
                        if (!export && method == "DELETE")
                        {
                            if (!CheckToken(req)) { WriteJson(stream, 401, new Dictionary<string, object> { { "error", "Código incorrecto" } }); return; }
                            if (File.Exists(file)) File.Delete(file);
                            WriteJson(stream, 200, new Dictionary<string, object> { { "ok", true } });
                            return;
                        }
                    }
                }
                if ((p == "/" || p == "/index.html") && method == "GET")
                {
                    byte[] html = Resource("index.html");
                    if (html == null) { WriteText(stream, 404, "No encontrado"); return; }
                    WriteResponse(stream, 200, "text/html; charset=utf-8", null, html);
                    return;
                }
                if (p == "/vendor/qrcode.js" && method == "GET")
                {
                    byte[] js = Resource("qrcode.js");
                    if (js == null) { WriteText(stream, 404, "No encontrado"); return; }
                    WriteResponse(stream, 200, "text/javascript; charset=utf-8", null, js);
                    return;
                }
                WriteText(stream, 404, "No encontrado");
            }
            catch (Exception ex)
            {
                try { WriteJson(stream, 500, new Dictionary<string, object> { { "error", ex.Message } }); } catch { }
            }
        }

        static byte[] Resource(string suffix)
        {
            var asm = Assembly.GetExecutingAssembly();
            string full = asm.GetManifestResourceNames().FirstOrDefault(n => n.EndsWith(suffix, StringComparison.OrdinalIgnoreCase));
            if (full == null) return null;
            using (var s = asm.GetManifestResourceStream(full))
            using (var ms = new MemoryStream())
            {
                s.CopyTo(ms);
                return ms.ToArray();
            }
        }

        static void WriteText(NetworkStream stream, int status, string text)
        {
            WriteResponse(stream, status, "text/plain; charset=utf-8", null, Encoding.UTF8.GetBytes(text));
        }

        static void WriteJson(NetworkStream stream, int status, object body)
        {
            WriteResponse(stream, status, "application/json; charset=utf-8", null, Encoding.UTF8.GetBytes(Json.Serialize(body)));
        }

        static void WriteResponse(NetworkStream stream, int status, string contentType, string disposition, byte[] body)
        {
            if (body == null) body = new byte[0];
            var sb = new StringBuilder();
            sb.Append("HTTP/1.1 ").Append(status).Append(" ").Append(Reason(status)).Append("\r\n");
            if (contentType != null) sb.Append("Content-Type: ").Append(contentType).Append("\r\n");
            if (disposition != null) sb.Append("Content-Disposition: ").Append(disposition).Append("\r\n");
            sb.Append("Content-Length: ").Append(body.Length.ToString(CultureInfo.InvariantCulture)).Append("\r\n");
            sb.Append("Access-Control-Allow-Origin: *\r\n");
            sb.Append("Access-Control-Allow-Headers: Content-Type, X-Xt5-Token\r\n");
            sb.Append("Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS\r\n");
            sb.Append("Access-Control-Allow-Private-Network: true\r\n");
            sb.Append("Cache-Control: no-store\r\n");
            sb.Append("Connection: close\r\n\r\n");
            byte[] head = Encoding.ASCII.GetBytes(sb.ToString());
            stream.Write(head, 0, head.Length);
            if (body.Length > 0) stream.Write(body, 0, body.Length);
            stream.Flush();
        }

        static string Reason(int status)
        {
            switch (status)
            {
                case 200: return "OK";
                case 204: return "No Content";
                case 400: return "Bad Request";
                case 401: return "Unauthorized";
                case 404: return "Not Found";
                case 500: return "Internal Server Error";
                default: return "OK";
            }
        }

        static List<string> LanAddresses()
        {
            var outList = new List<string>();
            try
            {
                foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
                    foreach (var ua in ni.GetIPProperties().UnicastAddresses)
                    {
                        if (ua.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(ua.Address))
                            outList.Add(ua.Address.ToString());
                    }
                }
            }
            catch { }
            return outList;
        }

        // ------------------------------------------------------------------ Datos

        static object ReadJsonFile(string file)
        {
            try
            {
                if (!File.Exists(file)) return null;
                return Json.DeserializeObject(File.ReadAllText(file, Encoding.UTF8));
            }
            catch { return null; }
        }

        static Dictionary<string, object> ReadTrip(string file)
        {
            return ReadJsonFile(file) as Dictionary<string, object>;
        }

        static List<Dictionary<string, object>> Summaries()
        {
            var list = new List<Dictionary<string, object>>();
            if (Directory.Exists(tripsDir))
            {
                foreach (string file in Directory.GetFiles(tripsDir, "trip-*.json"))
                {
                    var t = ReadTrip(file);
                    if (t == null) continue;
                    t.Remove("track");
                    list.Add(t);
                }
            }
            list.Sort((a, b) => Num(Get(b, "endedAt"), 0).CompareTo(Num(Get(a, "endedAt"), 0)));
            return list;
        }

        static object Get(Dictionary<string, object> d, string key)
        {
            object v;
            return d != null && d.TryGetValue(key, out v) ? v : null;
        }

        static double Num(object o, double fallback)
        {
            if (o == null) return fallback;
            try { return Convert.ToDouble(o, CultureInfo.InvariantCulture); }
            catch { return fallback; }
        }

        static string Str(Dictionary<string, object> d, string key)
        {
            object v = Get(d, key);
            return v == null ? null : Convert.ToString(v, CultureInfo.InvariantCulture);
        }

        static string SafeSlug(string text)
        {
            var sb = new StringBuilder();
            foreach (char c in (text ?? "").ToLowerInvariant())
            {
                if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) sb.Append(c);
                else if (sb.Length > 0 && sb[sb.Length - 1] != '-') sb.Append('-');
            }
            string s = sb.ToString().Trim('-');
            return s.Length > 0 ? s : "viaje";
        }

        static Dictionary<string, object> Stats()
        {
            var all = Summaries();
            var list = all.Where(t => Num(Get(t, "distanceM"), 0) > 50).ToList();
            double totalDistanceM = list.Sum(t => Num(Get(t, "distanceM"), 0));
            double totalDurationS = list.Sum(t => Num(Get(t, "durationS"), 0));
            var withCons = list.Where(t => Num(Get(t, "consumptionWhKm"), 0) > 0).ToList();
            double totalEnergy = withCons.Sum(t => Num(Get(t, "consumptionWhKm"), 0) * (Num(Get(t, "distanceM"), 0) / 1000.0));
            double totalKm = withCons.Sum(t => Num(Get(t, "distanceM"), 0) / 1000.0);
            double? avg = totalKm > 0 ? (double?)(totalEnergy / totalKm) : null;
            double? estRange = avg.HasValue ? (double?)(648.0 / avg.Value) : null;
            var trend = withCons.OrderBy(t => Num(Get(t, "endedAt"), 0)).Select(t =>
            {
                double wh = Num(Get(t, "consumptionWhKm"), 0);
                return new Dictionary<string, object>
                {
                    { "id", Get(t, "id") },
                    { "endedAt", Get(t, "endedAt") },
                    { "whKm", Math.Round(wh, 1) },
                    { "rangeKm", Math.Round(648.0 / wh, 1) }
                };
            }).ToList();
            return new Dictionary<string, object>
            {
                { "count", all.Count },
                { "totalDistanceM", totalDistanceM },
                { "totalDurationS", totalDurationS },
                { "avgConsumptionWhKm", avg },
                { "estimatedRangeKm", estRange },
                { "trend", trend }
            };
        }

        static string IsoTime(double startedAt, double t)
        {
            double ms = startedAt + t * 1000.0;
            try
            {
                return new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(ms).ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture);
            }
            catch { return "1970-01-01T00:00:00.000Z"; }
        }

        static string XmlEsc(string s)
        {
            return (s ?? "").Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\"", "&quot;");
        }

        static string ToGpx(Dictionary<string, object> trip)
        {
            double startedAt = Num(Get(trip, "startedAt"), 0);
            string name = Str(trip, "routeName") ?? "Viaje";
            var sb = new StringBuilder();
            sb.Append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
            sb.Append("<gpx version=\"1.1\" creator=\"XT5 Control\" xmlns=\"http://www.topografix.com/GPX/1/1\">\n");
            sb.Append("  <metadata><name>").Append(XmlEsc(name)).Append("</name><time>").Append(IsoTime(startedAt, 0)).Append("</time></metadata>\n");
            sb.Append("  <trk>\n    <name>").Append(XmlEsc(name)).Append("</name>\n    <trkseg>\n");
            var track = Get(trip, "track") as object[];
            if (track != null)
            {
                foreach (var item in track)
                {
                    var p = item as Dictionary<string, object>;
                    if (p == null) continue;
                    object lat = Get(p, "lat"), lon = Get(p, "lon");
                    if (!(lat is double || lat is int || lat is decimal || lat is long)) continue;
                    if (!(lon is double || lon is int || lon is decimal || lon is long)) continue;
                    sb.Append("      <trkpt lat=\"").Append(Convert.ToString(lat, CultureInfo.InvariantCulture)).Append("\" lon=\"")
                      .Append(Convert.ToString(lon, CultureInfo.InvariantCulture)).Append("\"><time>")
                      .Append(IsoTime(startedAt, Num(Get(p, "t"), 0))).Append("</time><extensions><speed>")
                      .Append(Num(Get(p, "v"), 0).ToString("0.0", CultureInfo.InvariantCulture))
                      .Append("</speed><battery>").Append(Get(p, "b") == null ? "" : Convert.ToString(Get(p, "b"), CultureInfo.InvariantCulture))
                      .Append("</battery></extensions></trkpt>\n");
                }
            }
            sb.Append("    </trkseg>\n  </trk>\n</gpx>");
            return sb.ToString();
        }

        static string ToCsv(Dictionary<string, object> trip)
        {
            var sb = new StringBuilder();
            sb.Append("t_s,lat,lon,speed_kmh,battery_pct,voltage_v");
            var track = Get(trip, "track") as object[];
            if (track != null)
            {
                foreach (var item in track)
                {
                    var p = item as Dictionary<string, object>;
                    if (p == null) continue;
                    sb.Append("\n").Append(Fmt(Get(p, "t"))).Append(",").Append(Fmt(Get(p, "lat"))).Append(",")
                      .Append(Fmt(Get(p, "lon"))).Append(",").Append(Fmt(Get(p, "v"))).Append(",")
                      .Append(Fmt(Get(p, "b"))).Append(",").Append(Fmt(Get(p, "u")));
                }
            }
            return sb.ToString();
        }

        static string Fmt(object o)
        {
            if (o == null) return "";
            return Convert.ToString(o, CultureInfo.InvariantCulture);
        }
    }
}
