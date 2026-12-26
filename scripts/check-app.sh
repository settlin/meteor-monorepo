#!/usr/bin/env bash
# Creates a tiny app that uses both packages, lets the solver resolve it, builds it
# and runs one versioned write.
# Usage: scripts/check-app.sh <meteor-release>
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
release="$1"
app="$(mktemp -d)/app"

meteor create --minimal --release "$release" "$app"
cd "$app"
meteor npm install
mkdir -p packages
cp -r "$root/packages/vermongo" "$root/packages/accounts-zoho" packages/
meteor add settlin:vermongo settlin:accounts-zoho
# Left alone, the solver picks collection-hooks 1.x on Meteor 3 too, which vermongo() refuses.
case "$release" in
	3.*) meteor add matb33:collection-hooks@2.1.0 ;;
esac
cat >server/main.js <<'JS'
import {Meteor} from 'meteor/meteor';
import {Mongo} from 'meteor/mongo';

const Things = new Mongo.Collection('things').vermongo({timestamps: true});

Meteor.startup(async () => {
	try {
		const _id = await Things.insertAsync({title: 'a'});
		await Things.updateAsync(_id, {$set: {title: 'b'}});
		const versions = await Things.getVersionCollection().find({ref: _id}).fetchAsync();
		if (versions.length !== 1) throw new Error(`expected 1 version, got ${versions.length}`);
		console.log('APP CHECK OK');
		process.exit(0);
	} catch (error) {
		console.error(error);
		process.exit(1);
	}
});
JS
echo "import 'meteor/meteor';" >client/main.js
log=$(mktemp)
status=0
timeout 900 meteor run --once --port 3398 2>&1 | tee "$log" || status=$?
echo '--- resolved versions'
grep -E '^(meteor-base|mongo|matb33|dburles|lai|settlin|oauth|accounts|fetch|service-configuration)' .meteor/versions
grep -q 'APP CHECK OK' "$log" || status=1
exit "$status"
