// Settings, starting with Windows, pointer art, the update check and opening the studio.
// The studio (Electron) runs only while its window is open. Both sides share %APPDATA%\Cursor Critters\settings.json:
// each re-reads the file, changes only its own values and swaps the new file in, so neither undoes the other.
#pragma once
#include <winhttp.h>
#include <wtsapi32.h>
const wchar_t *const STUDIO = L"Cursor Critters Studio.exe", *const RUNKEY = L"Software\\Microsoft\\Windows\\CurrentVersion\\Run", *const RUNNAME = L"CursorCritters";
static const char *const SPECIES[3] = {"cat", "duck", "chicken"};
static wchar_t store[600], cfgFile[700], loaded[128]; static HINSTANCE inst;
static struct { bool on, visible, looks, home, border, startup, v2; int sp, pointer; float size, speed, gap, restAfter, opacity; wchar_t pet[128]; } O;

static const wchar_t *arg(const wchar_t *k) { const wchar_t *p = wcsstr(GetCommandLineW(), k); return p ? p + wcslen(k) : 0; }
static void text(const wchar_t *a, wchar_t *o, int max) { const wchar_t *k = a; while (k > GetCommandLineW() && *k != L'"' && *k != L' ') k--; wchar_t end = *k; int n = 0; while (a[n] && a[n] != end && n < max - 1) { o[n] = a[n]; n++; } o[n] = 0; }
static void path(wchar_t *o, int max, const wchar_t *a, const wchar_t *b, const wchar_t *c = L"") { wcscpy_s(o, max, a); wcscat_s(o, max, b); wcscat_s(o, max, c); }

// ---- just enough JSON: find or replace one value of an object ----
static char *space(char *p) { while (*p && (unsigned char)*p <= ' ') p++; return p; }
static char *value(char *p) { // just past the value that starts here
  int depth = 0; do { if (*p == '"') { for (p++; *p && *p != '"'; p++) if (*p == '\\' && p[1]) p++; if (*p) p++; } else if (*p == '{' || *p == '[') { depth++; p++; } else if (*p == '}' || *p == ']') { depth--; p++; } else if (depth) p++; else while (*p && !strchr(",}] \r\n\t", *p)) p++; } while (*p && depth > 0); return p;
}
static char *get(char *o, const char *key, char **end = 0) {
  size_t n = strlen(key); if (!o || *(o = space(o)) != '{') return 0; o = space(o + 1);
  while (*o == '"') { char *k = o + 1, *e = value(o), *v = space(e); if (*v != ':') return 0; v = space(v + 1); char *z = value(v); if ((size_t)(e - 1 - k) == n && !memcmp(k, key, n)) { if (end) *end = z; return v; } o = space(z); if (*o != ',') return 0; o = space(o + 1); }
  return 0;
}
static bool flag(char *o, const char *k, bool d) { char *v = get(o, k); return v ? *v == 't' : d; }
static float number(char *o, const char *k, float d, float lo, float hi) { char *v = get(o, k); if (!v || !strchr("-0123456789", *v)) return d; float x = 0, s = 1, f = 1; if (*v == '-') { s = -1; v++; } for (; *v >= '0' && *v <= '9'; v++) x = x * 10 + *v - '0'; if (*v == '.') for (v++; *v >= '0' && *v <= '9'; v++) x += (*v - '0') * (f *= .1f); return clampf(x * s, lo, hi); }
static bool is(char *v, const char *s) { size_t n = strlen(s); return v && *v == '"' && !strncmp(v + 1, s, n) && v[n + 1] == '"'; }

static char *slurp() { // the settings, with room to change one value; free with VirtualFree
  for (int i = 0; i < 5; i++, Sleep(20)) { HANDLE f = CreateFileW(cfgFile, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, 0, OPEN_EXISTING, 0, 0); if (f == INVALID_HANDLE_VALUE) { if (GetLastError() == ERROR_FILE_NOT_FOUND || GetLastError() == ERROR_PATH_NOT_FOUND) return 0; continue; }
    DWORD n = GetFileSize(f, 0), got = 0; char *b = n && n < 1 << 20 ? (char *)VirtualAlloc(0, n + 256, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE) : 0; if (b) ReadFile(f, b, n, &got, 0); CloseHandle(f); if (b && got == n) return b; if (b) VirtualFree(b, 0, MEM_RELEASE); }
  return 0;
}
static void put(const char *key, const char *val) {
  char *b = slurp(), *end; if (!b) return; char *v = get(b, key, &end); size_t n = strlen(b), k = strlen(val); // it is always there: the studio writes every setting
  if (v && k < 200) { memmove(v + k, end, b + n - end + 1); memcpy(v, val, k); wchar_t t[720]; path(t, 720, cfgFile, L".pet.tmp"); HANDLE f = CreateFileW(t, GENERIC_WRITE, 0, 0, CREATE_ALWAYS, 0, 0); if (f != INVALID_HANDLE_VALUE) { DWORD w = 0, z = (DWORD)strlen(b); bool ok = WriteFile(f, b, z, &w, 0) && w == z; CloseHandle(f); for (int i = 0; ok && i < 10 && !MoveFileExW(t, cfgFile, MOVEFILE_REPLACE_EXISTING); i++) Sleep(15); DeleteFileW(t); } }
  VirtualFree(b, 0, MEM_RELEASE);
}
static void readSettings() {
  char *b = slurp(), *v; if (!b && O.on && GetFileAttributesW(cfgFile) != INVALID_FILE_ATTRIBUTES) return; // busy: keep what we have
  O.on = true; O.visible = flag(b, "visible", true); v = get(b, "looks"); O.looks = v && *v == '{'; O.home = flag(b, "home", true); O.border = flag(b, "border", true); O.startup = flag(b, "startup", false); O.v2 = get(b, "v") != 0;
  O.sp = 0; v = get(b, "species"); for (int i = 1; i < 3; i++) if (is(v, SPECIES[i])) O.sp = i; v = get(b, "pointer"); O.pointer = is(v, "arrow") ? 1 : is(v, "dot") ? 2 : 0;
  O.size = number(b, "size", 29, 10, 120); O.speed = number(b, "speed", 1, .1f, 4); O.gap = number(b, "gap", .2f, 0, 5); O.restAfter = number(b, "restAfter", 8, 1, 86400); O.opacity = number(b, "opacity", 1, .1f, 1);
  O.pet[0] = 0; v = get(get(b, "pets"), SPECIES[O.sp]); if (v && *v == '"') { int n = 0; for (v++; n < 100 && (isalnum((unsigned char)*v) || *v == '-' || *v == '.'); v++) O.pet[n++] = *v; O.pet[*v == '"' ? n : 0] = 0; }
  if (b) VirtualFree(b, 0, MEM_RELEASE);
}

// ---- the studio ----
static HANDLE studio;
static bool studioPath(wchar_t *exe) { const wchar_t *a = arg(L"--studio="); if (a) text(a, exe, 700); else { GetModuleFileNameW(0, exe, 600); wcscpy_s(wcsrchr(exe, L'\\') + 1, 80, L"studio\\"); wcscat_s(exe, 700, STUDIO); } return GetFileAttributesW(exe) != INVALID_FILE_ATTRIBUTES; }
static bool installed() { return !arg(L"--studio="); } // else running from the source code
static HANDLE launch(const wchar_t *extra) {
  wchar_t exe[700], line[2400]; if (!studioPath(exe)) return 0; const wchar_t *a = arg(L"--app="); wchar_t app[600] = L""; if (a) text(a, app, 600);
  wcscpy_s(line, L"\""); wcscat_s(line, exe); wcscat_s(line, L"\""); if (*app) { wcscat_s(line, L" \""); wcscat_s(line, app); wcscat_s(line, L"\""); } wcscat_s(line, L" \"--data="); wcscat_s(line, store); wcscat_s(line, L"\" "); wcscat_s(line, extra);
  STARTUPINFOW s = {sizeof s}; PROCESS_INFORMATION p; if (!CreateProcessW(exe, line, 0, 0, FALSE, 0, 0, 0, &s, &p)) return 0; AllowSetForegroundWindow(p.dwProcessId); CloseHandle(p.hThread); return p.hProcess;
}
static bool running(HANDLE &h) { if (h && WaitForSingleObject(h, 0) == WAIT_OBJECT_0) { CloseHandle(h); h = 0; } return h != 0; }
static void openStudio() { if (running(studio)) { AllowSetForegroundWindow(ASFW_ANY); HANDLE h = launch(L""); if (h) CloseHandle(h); } else studio = launch(L""); } // a second one only brings the first to the front
static BOOL CALLBACK shut(HWND w, LPARAM exe) { // any window of the studio's, however it was opened
  DWORD p, n = 700; GetWindowThreadProcessId(w, &p); wchar_t f[700]; if (!IsWindowVisible(w)) return TRUE; HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, p); if (!h) return TRUE; if (QueryFullProcessImageNameW(h, 0, f, &n) && !_wcsicmp(f, (wchar_t *)exe)) PostMessageW(w, WM_CLOSE, 0, 0); CloseHandle(h); return TRUE;
}
static void closeStudio() { wchar_t exe[700]; if (!arg(L"--bench=") && studioPath(exe)) EnumWindows(shut, (LPARAM)exe); }
static HANDLE baker; static ULONGLONG baked;
static void bake() { if (running(studio) || running(baker) || (baked && GetTickCount64() - baked < 60000)) return; baked = GetTickCount64(); baker = launch(L"--bake"); } // models missing: after an update, for example

// ---- starting with Windows ----
static void autostart(bool chosen) { // chosen: just switched on or off in the studio
  if (!installed() || arg(L"--data=")) return; HKEY k; if (RegCreateKeyExW(HKEY_CURRENT_USER, RUNKEY, 0, 0, 0, KEY_SET_VALUE, 0, &k, 0)) return;
  if (O.startup) { wchar_t exe[600], v[640]; GetModuleFileNameW(0, exe, 600); path(v, 640, L"\"", exe, L"\" --hidden"); RegSetValueExW(k, RUNNAME, 0, REG_SZ, (BYTE *)v, (DWORD)(wcslen(v) + 1) * 2); } else if (chosen) RegDeleteValueW(k, RUNNAME); RegCloseKey(k);
  if (chosen && !RegOpenKeyExW(HKEY_CURRENT_USER, L"Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run", 0, KEY_SET_VALUE, &k)) { RegDeleteValueW(k, RUNNAME); RegCloseKey(k); } // forget an "off" from Task Manager
}

// ---- the matching pointer ----
static int pointerKind; static V3 pointerTint;
static void resetPointer() { SystemParametersInfoW(SPI_SETCURSORS, 0, 0, 0); }
static HCURSOR pointerArt(int kind, V3 tint) {
  static const float ARROW[14] = {5, 5, 5, 23, 10, 18.6f, 13.6f, 26, 17.6f, 24, 14.2f, 17, 20.6f, 16.4f}; int n = GetSystemMetrics(SM_CXCURSOR); if (n < 16 || n > 256) n = 32; float k = n / 32.f;
  BITMAPINFO b = {{sizeof(BITMAPINFOHEADER), n, -n, 1, 32}}; DWORD *px; HBITMAP c = CreateDIBSection(0, &b, DIB_RGB_COLORS, (void **)&px, 0, 0), m = CreateBitmap(n, n, 1, 1, 0); if (!c || !m) return 0;
  for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
    float X = (x + .5f) / k, Y = (y + .5f) / k, d = kind == 2 ? hypotf(X - 16, Y - 16) : poly(ARROW, 7, X, Y), a = 0; V3 q = {0, 0, 0}; const float R[2][3] = {{3, 1.4f, 0}, {4, 3.1f, 2.1f}}; const V3 col[3] = {{1, 1, 1}, INK, tint};
    for (int i = 0; i < 3; i++) { float e = clampf(.5f - (d - R[kind == 2][i]) * k); q = q * (1 - e) + col[i] * e; a = a * (1 - e) + e; }
    if (a > 0) q = q * (1 / a); px[y * n + x] = (DWORD)(a * 255 + .5f) << 24 | (DWORD)(clampf(q.x) * 255 + .5f) << 16 | (DWORD)(clampf(q.y) * 255 + .5f) << 8 | (DWORD)(clampf(q.z) * 255 + .5f); }
  ICONINFO i = {FALSE, (DWORD)lrintf((kind == 2 ? 16 : 2) * k), 0, m, c}; i.yHotspot = i.xHotspot; HCURSOR r = (HCURSOR)CreateIconIndirect(&i); DeleteObject(c); DeleteObject(m); return r;
}
static void applyPointer(bool again = false) { // the dot replaces every pointer, the arrow only the arrow
  static const WORD ids[] = {32512, 32513, 32514, 32515, 32516, 32631, 32642, 32643, 32644, 32645, 32646, 32648, 32649, 32650, 32651, 32671, 32672};
  if (arg(L"--bench=")) return; int kind = O.visible && H ? O.pointer : 0; V3 tint = {0, 0, 0}; if (H) for (int i = 0; i < H->own; i++) if (D[i].attach == SKIN) tint = D[i].a;
  if (!again && kind == pointerKind && (!kind || !memcmp(&tint, &pointerTint, sizeof tint))) return; if (pointerKind) resetPointer(); pointerKind = kind; pointerTint = tint; if (!kind) return;
  HCURSOR c = pointerArt(kind, tint); if (!c) return; for (int i = 0; i < (kind == 2 ? 17 : 1); i++) { HCURSOR k = CopyCursor(c); if (k && !SetSystemCursor(k, ids[i])) DestroyCursor(k); } DestroyCursor(c); // Windows keeps the copy
}

// ---- "Cursor Critters.exe --check": a separate, short-lived process, so the pet never loads any network code ----
static int version(const char *p) { int v[3] = {0}, i = 0; if (*p == 'v') p++; for (; *p; p++) { if (*p == '.') { if (++i > 2) return 0; } else if (*p >= '0' && *p <= '9') v[i] = std::min(999, v[i] * 10 + *p - '0'); else break; } return i == 2 && *p == '"' ? v[0] * 1000000 + v[1] * 1000 + v[2] : 0; }
static int check() {
  wchar_t exe[600], t[700], f[900]; GetTempPathW(600, exe); path(t, 700, exe, L"cursor-critters-update-*"); WIN32_FIND_DATAW w; HANDLE q = FindFirstFileW(t, &w); // installers left by earlier updates
  if (q != INVALID_HANDLE_VALUE) { do { path(f, 900, exe, w.cFileName); if (!(w.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) || w.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT) continue; wchar_t g[1000]; path(g, 1000, f, L"\\Cursor-Critters-Setup.exe"); DeleteFileW(g); RemoveDirectoryW(f); } while (FindNextFileW(q, &w)); FindClose(q); }
  GetModuleFileNameW(0, exe, 600); int mine = 0; DWORD z = GetFileVersionInfoSizeW(exe, 0); void *v = LocalAlloc(LPTR, z + 1); VS_FIXEDFILEINFO *i; UINT n; if (v && GetFileVersionInfoW(exe, 0, z, v) && VerQueryValueW(v, L"\\", (void **)&i, &n)) mine = HIWORD(i->dwFileVersionMS) * 1000000 + LOWORD(i->dwFileVersionMS) * 1000 + HIWORD(i->dwFileVersionLS);
  static char body[1 << 18]; DWORD got = 0, k, code = 0, sz = 4; HINTERNET s = WinHttpOpen(L"CursorCritters", WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, 0, 0, 0), c = 0, r = 0; if (s) WinHttpSetTimeouts(s, 10000, 10000, 10000, 10000);
  if (s && (c = WinHttpConnect(s, L"api.github.com", 443, 0)) && (r = WinHttpOpenRequest(c, L"GET", L"/repos/AdiyanAbdurRahman/cursor-critters/releases/latest", 0, 0, 0, WINHTTP_FLAG_SECURE)) && WinHttpSendRequest(r, L"Accept: application/vnd.github+json", (DWORD)-1, 0, 0, 0, 0) && WinHttpReceiveResponse(r, 0) && WinHttpQueryHeaders(r, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, 0, &code, &sz, 0) && code == 200)
    while (got < sizeof body - 1 && WinHttpReadData(r, body + got, sizeof body - 1 - got, &k) && k) got += k;
  char *tag = get(body, "tag_name"); int theirs = tag && *tag == '"' ? version(tag + 1) : 0; if (r) WinHttpCloseHandle(r); if (c) WinHttpCloseHandle(c); if (s) WinHttpCloseHandle(s);
  if (arg(L"--dry")) return !theirs ? 1 : theirs > mine ? 2 : 0; if (mine && theirs > mine) { HANDLE h = launch(L"--update"); if (h) CloseHandle(h); } return 0; // the studio's updater checks it again, shows what's new and asks
}
static void checkLater() { wchar_t exe[600], line[1300]; GetModuleFileNameW(0, exe, 600); path(line, 1300, L"\"", exe, L"\" --check"); const wchar_t *a = arg(L"--data="); if (a) { wcscat_s(line, L" \"--data="); wcscat_s(line, store); wcscat_s(line, L"\""); } STARTUPINFOW s = {sizeof s}; PROCESS_INFORMATION p; if (CreateProcessW(exe, line, 0, 0, FALSE, 0, 0, 0, &s, &p)) { CloseHandle(p.hThread); CloseHandle(p.hProcess); } }
