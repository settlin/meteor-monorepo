#!/usr/bin/env bash
# Runs the tests of one -mv3 behavior package, under mocha and Tinytest, server
# and client.
# Usage: scripts/behaviors-mv3/test.sh <meteor-release> <package-dir-name>
# e.g.   scripts/behaviors-mv3/test.sh 2.16 astronomy-meta-behavior-mv3
# Needs meteor on PATH and puppeteer installed in node_modules.
set -uo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
release="$1"
package="$2"
port=3399
status=0

# Test outside the repository: its root is a Meteor app with other packages.
work=$(mktemp -d)
mkdir "$work/packages"
cp -r "$root/packages/$package" "$work/packages/"
# settlin:astronomy 3.0.0 may not be on Atmosphere yet, so take it from git.
git clone --quiet --depth 1 --branch main \
	https://github.com/settlin/meteor-astronomy.git "$work/packages/astronomy" || exit 1
export NODE_PATH="$root/node_modules"
export METEOR_PACKAGE_DIRS="$work/packages"
cd "$work/packages/$package" || exit 1

for driver in meteortesting:mocha test-in-console; do
	echo "=== $driver ($release)"
	log=$(mktemp)
	setsid meteor test-packages ./ --release "$release" \
		--driver-package "$driver" --port $port >"$log" 2>&1 &
	server=$!
	for _ in $(seq 360); do
		grep -q 'App running at' "$log" && break
		grep -q 'Build failed\|errors prevented startup\|Exited with code' "$log" && break
		kill -0 $server 2>/dev/null || break
		sleep 5
	done
	if grep -q 'App running at' "$log"; then
		timeout 900 node "$root/scripts/behaviors-mv3/browser-runner.cjs" "http://localhost:$port/" || status=1
	else
		status=1
	fi
	cat "$log"
	# the server mocha summary does not set the exit code, so read it from the log
	grep -aqE '[0-9]+ failing' "$log" && status=1
	if [ "$driver" = meteortesting:mocha ]; then
		grep -aqE '[1-9][0-9]* passing' "$log" || status=1
	fi
	kill -- -$server 2>/dev/null
	wait $server 2>/dev/null
done
echo "RESULT ($package, $release) exit=$status"
exit $status
