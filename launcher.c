// Kin.app's front door. However the app is opened (Finder, the Dock, run.sh, or macOS reopening it after a
// permission), this moves into kin's home, ~/Library/Application Support/kin, and starts kin through kin.sh there,
// which starts kin and the compiler beside it. kin runs as this app's child, so macOS treats it as Kin.app: the
// Screen Recording permission given to Kin is kin's. What kin prints goes to ~/Library/Logs/kin.log.
// First it asks kin's keeper, beside it as kin-keeper, to keep time once a minute from now on (ADR 0018): the
// keeper tells the person what has come even when kin is closed.
#include <fcntl.h>
#include <mach-o/dyld.h>
#include <signal.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <unistd.h>

extern char **environ;
static pid_t child;

static void pass_on(int sig) { if (child > 0) kill(child, sig); }

int main(void) {
    char self[4096], vow[4200], kin[4096], log[4096];
    uint32_t size = sizeof self;
    const char *home = getenv("HOME");
    if (!home || _NSGetExecutablePath(self, &size) != 0) return 1;
    // opened from its disk image, or from the read-only copy macOS runs a fresh download as: it moves into Applications
    // and opens from there (move-in.sh). If it cannot, it opens where it is
    char *in = strstr(self, "/Contents/MacOS/");
    if (in && (!strncmp(self, "/Volumes/", 9) || strstr(self, "/AppTranslocation/"))) {
        char script[4200], app[4096];
        snprintf(app, sizeof app, "%.*s", (int)(in - self), self);
        snprintf(script, sizeof script, "%s/Contents/Resources/move-in.sh", app);
        char *move[] = {"sh", script, app, "/Applications", NULL};
        pid_t m;
        int ms = 1;
        if (posix_spawn(&m, "/bin/sh", NULL, NULL, move, environ) == 0) waitpid(m, &ms, 0);
        if (ms == 0) return 0;
    }
    snprintf(kin, sizeof kin, "%s/Library/Application Support", home);
    mkdir(kin, 0755);
    snprintf(kin, sizeof kin, "%s/Library/Application Support/kin", home);
    mkdir(kin, 0700);
    if (chdir(kin) != 0) return 1;
    // a released kin carries its own kin.sh and grow.sh in Resources/home: they go into kin's home each start, so
    // an update brings them too. A kin built by run.sh has none; run.sh puts them there itself
    char bundled[4200];
    snprintf(bundled, sizeof bundled, "%s", self);
    char *macos = strstr(bundled, "/Contents/MacOS/");
    if (macos) {
        snprintf(macos, sizeof bundled - (size_t)(macos - bundled), "/Contents/Resources/home/");
        struct stat st;
        if (stat(bundled, &st) == 0 && S_ISDIR(st.st_mode)) {
            char *copy[] = {"ditto", bundled, ".", NULL};
            pid_t c;
            int cs = 0;
            if (posix_spawn(&c, "/usr/bin/ditto", NULL, NULL, copy, environ) == 0) waitpid(c, &cs, 0);
        }
    }
    snprintf(vow, sizeof vow, "%s-vow", self);    // the Vow program sits beside this one, as Kin-vow
    snprintf(log, sizeof log, "%s/Library/Logs/kin.log", home);
    int fd = open(log, O_WRONLY | O_CREAT | O_APPEND, 0600);
    if (fd >= 0) { dup2(fd, 1); dup2(fd, 2); close(fd); }
    char keeper[4200];
    snprintf(keeper, sizeof keeper, "%s", self);
    char *slash = strrchr(keeper, '/');
    if (slash) {
        snprintf(slash + 1, sizeof keeper - (size_t)(slash + 1 - keeper), "kin-keeper");
        char *start[] = {keeper, "start", NULL};
        pid_t k;
        int ks = 0;
        if (posix_spawn(&k, keeper, NULL, NULL, start, environ) == 0) waitpid(k, &ks, 0);
    }
    signal(SIGTERM, pass_on);
    signal(SIGINT, pass_on);
    char *argv[] = {"sh", "kin.sh", vow, NULL};
    if (posix_spawn(&child, "/bin/sh", NULL, NULL, argv, environ) != 0) return 1;
    int status = 0;
    while (waitpid(child, &status, 0) < 0) {}
    return WIFEXITED(status) ? WEXITSTATUS(status) : 1;
}
