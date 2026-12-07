#!/usr/bin/env bash
DIRNAME="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIRNAME" || exit 1

if [ -n "${JAVA_HOME:-}" ] && [ -x "${JAVA_HOME}/bin/java" ]; then
    JAVA_CMD="${JAVA_HOME}/bin/java"
elif command -v java >/dev/null 2>&1; then
    JAVA_CMD="$(command -v java)"
elif [ -x /usr/libexec/java_home ]; then
    JAVA_HOME="$(/usr/libexec/java_home -v 17 2>/dev/null || true)"
    if [ -n "${JAVA_HOME:-}" ] && [ -x "${JAVA_HOME}/bin/java" ]; then
        JAVA_CMD="${JAVA_HOME}/bin/java"
    fi
fi

if [ -z "${JAVA_CMD:-}" ]; then
    echo "[ERROR] Java 17+ was not found. Set JAVA_HOME or add java to PATH." >&2
    exit 1
fi

APP_JAR="autotest-ide-${project.version}.jar"
for candidate in autotest-ide-*.jar; do
    if [ -f "$candidate" ]; then
        APP_JAR="$candidate"
        break
    fi
done

if [ ! -f "$APP_JAR" ]; then
    echo "[ERROR] Application file '$APP_JAR' was not found in $PWD" >&2
    exit 1
fi

APP_CLASSPATH="lib/*:lib/clib/*"
exec "$JAVA_CMD" -Xms128m -Xmx1024m -Dfile.encoding=UTF-8 -cp "$APP_JAR:$APP_CLASSPATH" org.autotest.ide.main.Main "$@"
