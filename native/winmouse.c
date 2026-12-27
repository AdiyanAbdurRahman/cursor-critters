// Tiny Node-API module: mouse button state, and swapping / restoring the system arrow.
// Node-API functions are looked up in the running exe, so no import library is needed.
#include <windows.h>
#include <stdint.h>
#include <stdbool.h>
typedef void *env_t, *val_t, *info_t; typedef val_t (*cb_t)(env_t, info_t);
static int (*fn_create)(env_t, const char *, size_t, cb_t, void *, val_t *);
static int (*fn_set)(env_t, val_t, const char *, val_t);
static int (*fn_u32)(env_t, uint32_t, val_t *);
static int (*fn_args)(env_t, info_t, size_t *, val_t *, val_t *, void **);
static int (*fn_str16)(env_t, val_t, wchar_t *, size_t, size_t *);

// bit 0: a button is down now, bit 1: one was pressed since the last call
static val_t buttons(env_t e, info_t i) {
  SHORT a = GetAsyncKeyState(VK_LBUTTON), b = GetAsyncKeyState(VK_RBUTTON); val_t r;
  fn_u32(e, (((a | b) & 0x8000) ? 1u : 0u) | (((a | b) & 1) ? 2u : 0u), &r); return r;
}
static val_t set_pointer(env_t e, info_t i) {
  size_t n = 1, len = 0; val_t a[1] = {0}, r; wchar_t path[1024] = {0}; uint32_t ok = 0;
  fn_args(e, i, &n, a, NULL, NULL);
  if (n == 1 && fn_str16(e, a[0], path, 1024, &len) == 0) {
    HCURSOR c = (HCURSOR)LoadImageW(NULL, path, IMAGE_CURSOR, 0, 0, LR_LOADFROMFILE | LR_DEFAULTSIZE);
    if (c) ok = SetSystemCursor(c, 32512) ? 1 : 0; // Windows takes ownership of c
  }
  fn_u32(e, ok, &r); return r;
}
// the same picture for every system pointer: text, links, busy, resize and so on
static val_t set_all(env_t e, info_t i) {
  static const DWORD ids[] = {32512, 32513, 32514, 32515, 32516, 32631, 32642, 32643, 32644, 32645, 32646, 32648, 32649, 32650, 32651, 32671, 32672};
  size_t n = 1, len = 0; val_t a[1] = {0}, r; wchar_t path[1024] = {0}; uint32_t ok = 0;
  fn_args(e, i, &n, a, NULL, NULL);
  if (n == 1 && fn_str16(e, a[0], path, 1024, &len) == 0)
    for (size_t k = 0; k < sizeof ids / sizeof *ids; k++) {
      HCURSOR c = (HCURSOR)LoadImageW(NULL, path, IMAGE_CURSOR, 0, 0, LR_LOADFROMFILE | LR_DEFAULTSIZE); // each call consumes its own copy
      if (c && SetSystemCursor(c, ids[k])) ok++; // ids this Windows version lacks are simply skipped
    }
  fn_u32(e, ok, &r); return r;
}
static val_t reset_pointer(env_t e, info_t i) { val_t r; fn_u32(e, SystemParametersInfoW(SPI_SETCURSORS, 0, NULL, 0) ? 1 : 0, &r); return r; }

__declspec(dllexport) val_t napi_register_module_v1(env_t e, val_t exports) {
  HMODULE h = GetModuleHandleW(NULL);
#define GET(v, n) if (!(*(FARPROC *)&v = GetProcAddress(h, n))) return exports
  GET(fn_create, "napi_create_function"); GET(fn_set, "napi_set_named_property"); GET(fn_u32, "napi_create_uint32"); GET(fn_args, "napi_get_cb_info"); GET(fn_str16, "napi_get_value_string_utf16");
  struct { const char *n; cb_t f; } list[] = {{"setAll", set_all}, {"buttons", buttons}, {"setPointer", set_pointer}, {"resetPointer", reset_pointer}};
  for (int k = 0; k < 4; k++) { val_t f; if (fn_create(e, list[k].n, (size_t)-1, list[k].f, NULL, &f) == 0) fn_set(e, exports, list[k].n, f); }
  return exports;
}
__declspec(dllexport) int32_t node_api_module_get_api_version_v1(void) { return 8; }
