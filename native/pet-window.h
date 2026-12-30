// The see-through windows, tray icon and main loop of pet.cpp.
#pragma once
const float VIEW = 5.2f, WIDE = 8, HVIEW = 4.8f, NEAR_HOME = 2.1f; // world units a picture covers
static struct { bool on, closing; float t, wait, x, y; } hs; static HWND host; static float dirty = -1; static double trimAt, pointAt; static int hz; static UINT barMade;
static double seconds() { static LARGE_INTEGER f, z; LARGE_INTEGER t; if (!f.QuadPart) { QueryPerformanceFrequency(&f); QueryPerformanceCounter(&z); } QueryPerformanceCounter(&t); return (t.QuadPart - z.QuadPart) / (double)f.QuadPart; }
// Starting up, menus and loading touch far more memory than drawing does. This hands all of it back to Windows;
// what is still needed returns by itself within a frame, and the rest stays away.
static void trim() { SetProcessWorkingSetSize(GetCurrentProcess(), (SIZE_T)-1, (SIZE_T)-1); trimAt = seconds() + 60; }
static void drop(Win &w) { if (w.bmp) { SelectObject(w.dc, GetStockObject(OEM_FIXED_FONT)); DeleteDC(w.dc); DeleteObject(w.bmp); w.bmp = 0; w.dc = 0; } w.bw = w.bh = 0; }
static bool hold(Win &w, int a, int b) { // room for a x b pixels, not much more
  if (w.bmp && a <= w.bw && b <= w.bh && w.bw * w.bh <= a * b * 2 + 4096) return true; drop(w); a = a + 23 & ~15; b = b + 23 & ~15;
  BITMAPINFO i = {{sizeof(BITMAPINFOHEADER), a, -b, 1, 32}}; w.dc = CreateCompatibleDC(0); w.bmp = CreateDIBSection(w.dc, &i, 0, (void **)&w.px, 0, 0); if (!w.bmp) { DeleteDC(w.dc); w.dc = 0; return false; } SelectObject(w.dc, w.bmp); w.bw = a; w.bh = b; return true;
}
static void need(Win &w, int n) { if (w.n != n) { drop(w); w.n = n; } }
static POINT drawnAt; static void show(Win &w, float left, float top) { SIZE z = {w.x1 - w.x0, w.y1 - w.y0}; POINT p = {(LONG)floorf(left) + w.x0, (LONG)floorf(top) + w.y0}, o = {0, 0}; BLENDFUNCTION b = {AC_SRC_OVER, 0, (BYTE)(O.opacity * 255 + .5f), AC_SRC_ALPHA}; if (&w == &pet) drawnAt = p; if (w.w && z.cx > 0 && z.cy > 0) UpdateLayeredWindow(w.w, 0, &p, &z, w.dc, &o, 0, &b, ULW_ALPHA); }
static void render(Win &w, const Scene &s, float view, float x, float y) { // x, y: where its feet are on screen
  need(w, (int)lrintf(view * U)); if (!w.n) return; float l = x - w.n / 2.f, t = y - w.n / 2.f - MIDY * CE * U, fx = l - floorf(l), fy = t - floorf(t); draw(w, s, w.n / 2.f + fx, w.n / 2.f + fy); show(w, l, t);
}
static bool shared; static float drawnX, drawnY; // for sliding a finished picture along
static void frame(float dt, float cx, float cy, bool down, bool clicked, bool paint = true) {
  int n = (int)ceilf(dt / .034f); if (n < 1) n = 1; float d = dt / n; // slow computer? several small steps per picture
  for (int i = 0; i < n; i++) { Ctl c = follow(d, cx, cy, down, clicked && !i); animate(d, c); effects(d, c); }
  static float late; late += dt; if (!paint && pet.bmp) { if (shared) return; /* its home is in the same picture */ POINT p = {drawnAt.x + lrintf(F.x - drawnX), drawnAt.y + lrintf(F.y - drawnY)}; SetWindowPos(pet.w, 0, p.x, p.y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOREDRAW | SWP_NOSENDCHANGING); return; }
  dt = late; late = 0; // for the house popping up and away
  Scene s = {true, false, 0, 0, 1}; bool apart = false; float k = 1;
  if (F.bed && F.mode != FOLLOW && F.mode != EXIT && (!hs.on || hs.closing)) { hs.on = true; hs.closing = false; hs.wait = 0; hs.x = F.bx; hs.y = F.by; dirty = -1; }
  if (hs.on) {
    float dx = (hs.x - F.x) / U, dz = (hs.y - F.y) / U / SE, r = hypotf(dx, dz); if (F.mode == FOLLOW) { hs.wait += dt; if (r > 1.7f || hs.wait > .7f) hs.closing = true; }
    hs.t = clampf(hs.t + (hs.closing ? -dt / .28f : dt / .5f)); float q = hs.t - 1; k = maxf(.001f, hs.closing ? hs.t * hs.t : 1 + 2.7f * q * q * q + 1.7f * q * q);
    if (hs.closing && hs.t <= 0) { hs.on = false; trimAt = seconds() + 1; } else if (r < NEAR_HOME) s = {true, true, dx, dz, k}; else apart = true;
  }
  if (apart) { if (dirty != k) { render(home, {false, true, 0, 0, k}, HVIEW, hs.x, hs.y); dirty = k; if (k == 1) { need(home, 0); trimAt = seconds() + 1; } if (home.w) ShowWindow(home.w, SW_SHOWNOACTIVATE); } } else if (dirty >= 0) { if (home.w) ShowWindow(home.w, SW_HIDE); need(home, 0); dirty = -1; }
  render(pet, s, s.house ? WIDE : VIEW, F.x, F.y); shared = s.house; drawnX = F.x; drawnY = F.y; static Mode was; if (was != F.mode) { was = F.mode; if (was == ASLEEP) trimAt = seconds() + 3; }
}
static bool calm() { return F.mode == ASLEEP ? F.mt > 1.5f : F.mode == FOLLOW && F.idle > 1.2f && !hs.on; }
static void noHome() { hs.on = false; if (dirty >= 0) dirty = 0; if (F.mode != FOLLOW) { F.mode = FOLLOW; F.idle = 0; F.indoors = false; } } // the next frame hides it
static void screen() { UINT d = pet.w ? GetDpiForWindow(pet.w) : 96; float dpr = d ? d / 96.f : 1, u = O.size * dpr; if (u != U) { noHome(); C.ink = clampf(42 / O.size, 1, 1.45f); } DPR = dpr; U = u; }
static void place() { POINT c; GetCursorPos(&c); memset(&F, 0, sizeof F); F.h = .4f; F.x = c.x - 90 * DPR; F.y = c.y + 24 * DPR; }

static void closeModel() { if (H) UnmapViewOfFile(H); H = 0; D = 0; if (mapping) CloseHandle(mapping); mapping = 0; if (file && file != INVALID_HANDLE_VALUE) CloseHandle(file); file = 0; }
static bool openModel(const wchar_t *p) { // read straight from the file, so it never counts as memory of ours
  int before = H ? H->sp : -1; HANDLE f = CreateFileW(p, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_DELETE, 0, OPEN_EXISTING, 0, 0); if (f == INVALID_HANDLE_VALUE) return false;
  HANDLE m = CreateFileMappingW(f, 0, PAGE_READONLY, 0, 0, 0); const Head *h = m ? (const Head *)MapViewOfFile(m, FILE_MAP_READ, 0, 0, 0) : 0; LARGE_INTEGER z = {0}; GetFileSizeEx(f, &z);
  if (!h || z.QuadPart < (LONGLONG)sizeof(Head) || h->magic != MAGIC || h->size != z.QuadPart || h->sp < 0 || h->sp > 2 || h->draws > 20) { if (h) UnmapViewOfFile(h); if (m) CloseHandle(m); CloseHandle(f); return false; }
  closeModel(); file = f; mapping = m; H = h; D = (const Draw *)(H + 1); DATA = (const unsigned char *)H + H->start; isCat = H->sp == CAT; isDuck = H->sp == DUCK; for (int i = 0; i < NBONE; i++) order[i] = i; if (!isCat) { order[1] = 2; order[2] = 1; }
  if (H->sp != before) { memset(&C, 0, sizeof C); C.ink = clampf(42 / O.size, 1, 1.45f); C.blink = 2; C.ft = 5; C.tgt = {0, .35f, 1.2f}; C.cq = {0, 0, 0, 1}; nfx = 0; noHome(); } if (dirty > 0) dirty = 0; return true;
}
static bool alive; // on the desktop right now
static void sync() { // make everything match the settings
  bool was = O.on, start = O.startup; readSettings(); if (!was) { if (O.startup) autostart(false); } else if (start != O.startup) autostart(true);
  if (O.looks && (!H || wcscmp(loaded, O.pet))) { wchar_t p[900]; path(p, 900, store, L"\\pets\\", O.pet); if (O.pet[0] && O.v2 && openModel(p)) wcscpy_s(loaded, O.pet); else if (host) bake(); }
  bool on = O.visible && O.looks && H; screen();
  if (on != alive) { alive = on; if (on) { place(); if (pet.w) ShowWindow(pet.w, SW_SHOWNOACTIVATE); } else { ShowWindow(pet.w, SW_HIDE); ShowWindow(home.w, SW_HIDE); need(pet, 0); need(home, 0); hs.on = false; dirty = -1; nfx = 0; for (Buf *b : {&corners, &band, &planes, &bins, &wobble}) if (b->p) { VirtualFree(b->p, 0, MEM_RELEASE); *b = {0, 0}; } } }
  if (host) applyPointer(); trimAt = seconds() + (on ? 1.5 : 0);
}
static void toggle() { put("visible", O.visible ? "false" : "true"); sync(); }
static NOTIFYICONDATAW nid;
static void addIcon() { if (!Shell_NotifyIconW(NIM_ADD, &nid)) Shell_NotifyIconW(NIM_MODIFY, &nid); }
static void menu(HWND w) {
  static const wchar_t *const N[3] = {L"Cat", L"Duck", L"Chicken"}; HMENU u = CreatePopupMenu(), s = CreatePopupMenu(); for (int i = 0; i < 3; i++) AppendMenuW(s, MF_STRING, 10 + i, N[i]); CheckMenuRadioItem(s, 10, 12, 10 + O.sp, MF_BYCOMMAND);
  AppendMenuW(u, MF_STRING, 1, L"Open studio"); AppendMenuW(u, MF_STRING | (O.visible ? MF_CHECKED : 0), 2, L"Show on desktop\tCtrl+Alt+C"); AppendMenuW(u, MF_POPUP, (UINT_PTR)s, L"Character"); AppendMenuW(u, MF_SEPARATOR, 0, 0); AppendMenuW(u, MF_STRING, 3, L"Quit");
  POINT p; GetCursorPos(&p); SetForegroundWindow(w); int r = TrackPopupMenu(u, TPM_RETURNCMD | TPM_NONOTIFY | TPM_RIGHTBUTTON, p.x, p.y, 0, w, 0); PostMessageW(w, WM_NULL, 0, 0); DestroyMenu(u);
  if (r == 1) openStudio(); if (r == 2) toggle(); if (r == 3) PostQuitMessage(0); if (r >= 10) { char v[16] = "\""; strcat_s(v, SPECIES[r - 10]); strcat_s(v, "\""); put("species", v); sync(); } trimAt = seconds() + 1.5;
}
static LRESULT CALLBACK proc(HWND w, UINT m, WPARAM a, LPARAM b) {
  if (m == WM_DPICHANGED) return 0;
  if (w == host) {
    if (m == WM_HOTKEY) toggle(); if (m == WM_APP + 1) openStudio(); if (barMade && m == barMade) addIcon(); // Explorer restarted
    if (m == WM_APP && LOWORD(b) == WM_LBUTTONUP) openStudio(); if (m == WM_APP && LOWORD(b) == WM_RBUTTONUP) menu(w);
    if (m == WM_DISPLAYCHANGE) { hz = 0; noHome(); pointAt = seconds() + .8; }
    if ((m == WM_POWERBROADCAST && a == PBT_APMRESUMEAUTOMATIC) || (m == WM_WTSSESSION_CHANGE && a == WTS_SESSION_UNLOCK)) pointAt = seconds() + .8; // Windows puts its own pointers back after these
    if (m == WM_CLOSE || (m == WM_ENDSESSION && a)) { if (m == WM_ENDSESSION && pointerKind) resetPointer(); PostQuitMessage(0); return 0; }
  }
  return DefWindowProcW(w, m, a, b);
}
static LONG WINAPI crashed(EXCEPTION_POINTERS *) { if (pointerKind) resetPointer(); return EXCEPTION_CONTINUE_SEARCH; }
static void bmp(const wchar_t *path, const DWORD *px, int w, int h) { BITMAPINFOHEADER i = {sizeof i, w, -h, 1, 32}; BITMAPFILEHEADER f = {0x4D42, (DWORD)(54 + w * h * 4), 0, 0, 54}; DWORD k; HANDLE o = CreateFileW(path, GENERIC_WRITE, 0, 0, CREATE_ALWAYS, 0, 0); WriteFile(o, &f, 14, &k, 0); WriteFile(o, &i, 40, &k, 0); WriteFile(o, px, w * h * 4, &k, 0); CloseHandle(o); }

// For testing, all with --data=<folder>: --bench=0 pointer still, 1 circling the screen every 6 s; --seconds=N then quit and
// --log; --film=out.bmp plays a script without any window: walk, stand, click, drag, sit, go home, sleep
static void film(const wchar_t *path) {
  const int COLS = 6, RN = 4, S = 260; DWORD *o = (DWORD *)VirtualAlloc(0, COLS * RN * S * S * 4, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE); for (int i = 0; i < COLS * RN * S * S; i++) o[i] = 0x6d8fb0; memset(&F, 0, sizeof F); F.h = .4f; F.x = 500; F.y = 500; float t = 0; int shot = 0;
  static const float at[24] = {.1f, .35f, .6f, 1.6f, 2.2f, 3.05f, 3.15f, 3.25f, 4.1f, 4.6f, 5.1f, 6.5f, 8.f, 11.5f, 12.2f, 13.f, 13.8f, 14.8f, 15.9f, 17.f, 18.2f, 20.f, 23.f, 26.f};
  while (shot < 24) { t += 1 / 60.f; float x = t < 1 ? 1300.f : 1000.f, y = t < 1 ? 520.f : 600.f; bool down = t > 4 && t < 4.8f, click = fabsf(t - 3) < .009f || fabsf(t - 4) < .009f; if (down) { x += 60 * sinf((t - 4) * 5); } if (t >= 4.8f) { x = 1000 + 60 * sinf(4); } frame(1 / 60.f, x, y, down, click);
    if (t >= at[shot]) { int ox = shot % COLS * S, oy = shot / COLS * S; for (int j = pet.y0; j < std::min(pet.y1, S); j++) for (int i = pet.x0; i < std::min(pet.x1, S); i++) { DWORD p = pet.px[(j - pet.y0) * pet.bw + i - pet.x0], &q = o[(oy + j) * COLS * S + ox + i]; float k = 1 - (p >> 24) / 255.f; DWORD r = 0; for (int c = 0; c < 24; c += 8) r |= (DWORD)((p >> c & 255) + (q >> c & 255) * k) << c; q = r; } shot++; } }
  bmp(path, o, COLS * S, RN * S);
}
int WINAPI wWinMain(HINSTANCE in, HINSTANCE, LPWSTR, int) {
  inst = in; static wchar_t tmp[1024]; const wchar_t *a = arg(L"--data="); DPR = 1;
  if (a) text(a, store, 600); else { GetEnvironmentVariableW(L"APPDATA", store, 500); wcscat_s(store, L"\\Cursor Critters"); } path(cfgFile, 700, store, L"\\settings.json");
  if (arg(L"--check")) return check();
  if ((a = arg(L"--film="))) { text(a, tmp, 1024); sync(); if (!H) return 3; film(tmp); return 0; }
  int bench = (a = arg(L"--bench=")) ? _wtoi(a) : -1; double stop = (a = arg(L"--seconds=")) ? _wtoi(a) : 1e18; const wchar_t *NAME = L"CursorCrittersPet"; bool hidden = arg(L"--hidden") != 0;
  if (bench < 0) { wcscpy_s(tmp, L"CursorCritters-"); wcscat_s(tmp, store); for (wchar_t *p = tmp; *p; p++) if (*p == L'\\') *p = L'/'; CreateMutexW(0, FALSE, tmp); if (GetLastError() == ERROR_ALREADY_EXISTS) { HWND w = 0; for (int i = 0; i < 40 && !(w = FindWindowW(NAME, store)); i++) Sleep(50); if (w && !hidden) { AllowSetForegroundWindow(ASFW_ANY); PostMessageW(w, WM_APP + 1, 0, 0); } return 0; } }
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); CreateDirectoryW(store, 0); SetUnhandledExceptionFilter(crashed);
  WNDCLASSW k = {0}; k.lpfnWndProc = proc; k.hInstance = inst; k.lpszClassName = NAME; RegisterClassW(&k); host = CreateWindowExW(0, NAME, store, WS_POPUP, 0, 0, 0, 0, 0, 0, inst, 0);
  for (Win *w : {&home, &pet}) w->w = CreateWindowExW(WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, NAME, L"", WS_POPUP, 0, 0, 0, 0, 0, 0, inst, 0);
  barMade = RegisterWindowMessageW(L"TaskbarCreated"); nid.cbSize = sizeof nid; nid.hWnd = host; nid.uID = 1; nid.uFlags = NIF_ICON | NIF_TIP | NIF_MESSAGE; nid.uCallbackMessage = WM_APP; nid.hIcon = (HICON)LoadImageW(inst, L"ICON", IMAGE_ICON, GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), 0); wcscpy_s(nid.szTip, L"Cursor Critters"); addIcon();
  seed = GetTickCount(); POINT c; GetCursorPos(&c); SetWindowPos(pet.w, 0, c.x, c.y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE); // so it knows its screen
  HANDLE wait[2] = {CreateWaitableTimerExW(0, 0, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS), FindFirstChangeNotificationW(store, FALSE, FILE_NOTIFY_CHANGE_FILE_NAME | FILE_NOTIFY_CHANGE_LAST_WRITE)};
  sync(); if (bench < 0) { RegisterHotKey(host, 1, MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, 'C'); WTSRegisterSessionNotification(host, NOTIFY_FOR_THIS_SESSION); if (!pointerKind && O.pointer) resetPointer(); /* tidy up if the last run ended abruptly */ if (!hidden || !O.looks) openStudio(); }
  double last = seconds(), next = last, raised = 0, busy = 0, worst = 0, asked = bench < 0 && installed() ? last + 4 : 1e18; float acc = 0; int skip = 0, pics = 0, looks = 0; MSG m; bool run = true, changed = false; FILETIME stamp = {0};
  while (run) {
    if (!hz) { HDC sc = GetDC(0); hz = GetDeviceCaps(sc, VREFRESH); ReleaseDC(0, sc); if (hz < 30) hz = 60; }
    double now = seconds(), w = !alive ? 1e9 : calm() ? .025 : 1. / hz; next = std::max(next + w, now + .001); if (next > now + w) next = now + w; if (!alive) next = std::min(std::min(trimAt, asked), stop); if (changed) next = std::min(next, now + .03);
    LARGE_INTEGER due; due.QuadPart = -(LONGLONG)(clampf((float)(next - now), 1e-6f, 1e5f) * 1e7); SetWaitableTimer(wait[0], &due, 0, 0, 0, 0);
    for (DWORD r; run && (r = MsgWaitForMultipleObjects(wait[1] == INVALID_HANDLE_VALUE ? 1 : 2, wait, FALSE, INFINITE, QS_ALLINPUT)) != WAIT_OBJECT_0;) {
      if (r == WAIT_OBJECT_0 + 1) { FindNextChangeNotification(wait[1]); WIN32_FILE_ATTRIBUTE_DATA q; if (GetFileAttributesExW(cfgFile, GetFileExInfoStandard, &q) && CompareFileTime(&q.ftLastWriteTime, &stamp)) { stamp = q.ftLastWriteTime; changed = true; if (!alive) break; } }
      bool was = alive; while (PeekMessageW(&m, 0, 0, 0, PM_REMOVE)) { if (m.message == WM_QUIT) { run = false; break; } TranslateMessage(&m); DispatchMessageW(&m); } if (was != alive || !alive) break;
    }
    if (!run) break; now = seconds(); float dt = (float)std::min(.25, now - last); last = now; if (now > stop) break;
    if (changed) { changed = false; sync(); } if (now > asked) { asked = 1e18; checkLater(); trimAt = now + 2; } if (pointAt && now > pointAt) { pointAt = 0; applyPointer(true); } if (now > trimAt) { trim(); if (!alive) trimAt = 1e18; } if (!alive) continue; looks++;
    GetCursorPos(&c); SHORT l = GetAsyncKeyState(VK_LBUTTON), r = GetAsyncKeyState(VK_RBUTTON); bool down = (l | r) & 0x8000, hit = (l | r) & 1; if (bench >= 0) { float q = (float)fmod(now / 6, 1) * 2 * PI, e = bench ? .35f : 0; c = {(LONG)(GetSystemMetrics(SM_CXSCREEN) * (.5f + e * cosf(q))), (LONG)(GetSystemMetrics(SM_CYSCREEN) * (.5f + e * sinf(q)))}; down = hit = false; }
    acc += dt; bool wake = down || hit || !F.has || hypotf(c.x - F.lx, c.y - F.ly) > 1; ++skip; if (calm() && !wake && skip < (F.mode == ASLEEP ? 4 : 2)) continue; // look often, so it reacts at once, but draw 20 pictures a second, or 10 asleep
    bool paint = calm() || hit || skip >= std::max(1, (int)lrint(hz / 45.)); // it moves at the screen's full rate, with about 50 pictures a second
    if (paint) skip = 0;
    if (now - raised > 3) { raised = now; for (Win *q : {&home, &pet}) SetWindowPos(q->w, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE); } // stay above the taskbar and new windows
    screen(); frame(acc, (float)c.x, (float)c.y, down, hit, paint); acc = 0; pics += paint; double e = seconds() - now; busy += e; worst = std::max(worst, e);
  }
  if (pointerKind) resetPointer(); Shell_NotifyIconW(NIM_DELETE, &nid); closeStudio();
  if ((a = arg(L"--log="))) { text(a, tmp, 1024); static char b[256]; int z = wsprintfA(b, "pictures %d looks %d seconds %d mean_us %d worst_us %d mode %d\n", pics, looks, (int)last, (int)(busy / std::max(1, pics) * 1e6), (int)(worst * 1e6), F.mode); DWORD w; HANDLE o = CreateFileW(tmp, GENERIC_WRITE, 0, 0, CREATE_ALWAYS, 0, 0); WriteFile(o, b, z, &w, 0); CloseHandle(o); }
  return 0;
}
