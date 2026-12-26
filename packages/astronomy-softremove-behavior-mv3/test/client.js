import { Meteor } from 'meteor/meteor';
import { testCase, ok, equal, rejection, sleep } from './harness.js';
import { SoftDoc, SecretDoc, docs, secrets } from './classes.js';

const call = (name, ...args) => new Promise((resolve, reject) => {
	Meteor.call(name, ...args, (error, result) => (error ? reject(error) : resolve(result)));
});
const settle = () => sleep(1000);
const stored = (name, id) => call('softremoveTest.stored', name, id);

// Puts a stored document in the client cache.
async function seed(id, values = {}, name = 'docs', Class = SoftDoc) {
	await call('softremoveTest.seed', name, { _id: id, title: 'first', removed: false, ...values });
	await new Promise((resolve) => Meteor.subscribe('softremoveTest', id, resolve));
	await settle();
	return new Class({ _id: id, title: 'first', _isNew: false, ...values });
}

testCase('softremove - client - async remove and restore go through the server', async () => {
	const doc = await seed('c-async');
	equal(await doc.softRemoveAsync(), 1);
	equal((await stored('docs', 'c-async')).removed, true);
	equal(await doc.softRestoreAsync(), 1);
	equal((await stored('docs', 'c-async')).removed, false);
});

testCase('softremove - client - a remove refused by an async server hook is rolled back', async () => {
	const doc = await seed('c-refused', { title: 'refused later' });
	equal((await rejection(doc.softRemoveAsync())).error, 'prevented');
	await settle();
	equal((await stored('docs', 'c-refused')).removed, false);
	equal(docs.findOne('c-refused').removed, false);
});

testCase('softremove - client - a secured class is refused', async () => {
	const doc = await seed('c-secret', {}, 'secrets', SecretDoc);
	equal((await rejection(doc.softRemoveAsync())).error, 403);
	await settle();
	equal((await stored('secrets', 'c-secret')).removed, false);
	equal(secrets.findOne('c-secret').removed, false);
});

testCase('softremove - client - the client cannot claim to be trusted', async () => {
	await seed('c-trusted', {}, 'secrets', SecretDoc);
	for (const method of ['softRemove', 'softRemoveAsync', 'softRestore', 'softRestoreAsync']) {
		const error = await rejection(new Promise((resolve, reject) => {
			Meteor.apply(
				`/Astronomy/${method}`,
				[{ className: 'SecretDoc', selector: { _id: 'c-trusted' }, trusted: true }],
				(err, result) => (err ? reject(err) : resolve(result)),
			);
		}));
		ok(error.error !== 404, `${method} is registered`);
	}
	equal((await stored('secrets', 'c-trusted')).removed, false);
});

testCase('softremove - client - sync softRemove reaches the server', async () => {
	// the sync API needs fibers on the server, so Meteor 2 only
	if (!(await call('softremoveTest.hasFibers'))) {
		return;
	}
	const doc = await seed('c-sync');
	await new Promise((resolve, reject) => doc.softRemove((error) => (error ? reject(error) : resolve())));
	equal((await stored('docs', 'c-sync')).removed, true);
	await new Promise((resolve, reject) => doc.softRestore((error) => (error ? reject(error) : resolve())));
	equal((await stored('docs', 'c-sync')).removed, false);
});
