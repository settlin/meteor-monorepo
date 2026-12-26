#!/usr/bin/env bash
# Runs the Tinytest suites of the packages, server and client.
# Usage: scripts/test-packages.sh <meteor-release> <package-dir>...
# Needs meteor on PATH and puppeteer where node can find it.
# HOOKS_VERSION pins the matb33:collection-hooks release under test.
set -uo pipefail
cd "$(dirname "$0")/.."
release="$1"
shift
port=3399
status=0
log=$(mktemp)

setsid meteor test-packages "$@" --release "$release" \
	--driver-package test-in-console --port $port >"$log" 2>&1 &
server=$!
for _ in $(seq 360); do
	grep -q 'App running at' "$log" && break
	grep -q 'Build failed\|errors prevented startup\|Exited with code\|Conflict:\|Waiting for file change' "$log" && break
	kill -0 $server 2>/dev/null || break
	sleep 5
done
if grep -q 'App running at' "$log"; then
	timeout 900 node scripts/browser-runner.cjs "http://localhost:$port/" || status=1
else
	status=1
fi
cat "$log"
kill -- -$server 2>/dev/null
wait $server 2>/dev/null
echo "RESULT ($release) exit=$status"
exit $status
