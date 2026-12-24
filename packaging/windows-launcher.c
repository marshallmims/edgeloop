// EdgeLoop.exe starts the bundled Node runtime and the desktop host.
// The tester double-clicks this file. Node does not need to be installed.

#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <stdio.h>

static void fail(const char *text) {
    MessageBoxA(NULL, text, "EdgeLoop Desktop", MB_OK | MB_ICONERROR);
}

int main(void) {
    HINSTANCE inst = NULL;
    HINSTANCE prev = NULL;
    LPSTR cmd = NULL;
    int show = 0;
    char exe[MAX_PATH];
    char dir[MAX_PATH];
    char node[MAX_PATH];
    char host[MAX_PATH];
    char command[MAX_PATH * 3];
    STARTUPINFOA si;
    PROCESS_INFORMATION pi;
    DWORD n = GetModuleFileNameA(NULL, exe, MAX_PATH);
    (void)inst; (void)prev; (void)cmd; (void)show;
    if (n == 0 || n >= MAX_PATH) {
        fail("EdgeLoop could not find its own folder.");
        return 1;
    }
    strcpy(dir, exe);
    for (int i = (int)strlen(dir) - 1; i >= 0; i--) {
        if (dir[i] == '\\' || dir[i] == '/') {
            dir[i] = 0;
            break;
        }
    }
    snprintf(node, MAX_PATH, "%s\\runtime\\node.exe", dir);
    snprintf(host, MAX_PATH, "%s\\desktop\\host.mjs", dir);
    if (GetFileAttributesA(node) == INVALID_FILE_ATTRIBUTES) {
        fail("This folder is missing runtime\\node.exe. Unzip the whole EdgeLoop Desktop folder, then open EdgeLoop.exe again.");
        return 1;
    }
    if (GetFileAttributesA(host) == INVALID_FILE_ATTRIBUTES) {
        fail("This folder is missing desktop\\host.mjs. Unzip the whole EdgeLoop Desktop folder, then open EdgeLoop.exe again.");
        return 1;
    }
    snprintf(command, sizeof(command), "\"%s\" \"%s\"", node, host);
    ZeroMemory(&si, sizeof(si));
    ZeroMemory(&pi, sizeof(pi));
    si.cb = sizeof(si);
    if (!CreateProcessA(NULL, command, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, dir, &si, &pi)) {
        fail("EdgeLoop could not start. If Windows Firewall asks, allow it on private networks.");
        return 1;
    }
    WaitForSingleObject(pi.hProcess, INFINITE);
    CloseHandle(pi.hProcess);
    CloseHandle(pi.hThread);
    return 0;
}
