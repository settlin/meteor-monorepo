import { Meteor } from 'meteor/meteor';
import { testCase, ok, equal, rejection } from './harness.js';
import { SoftDoc, SecretDoc, PlainDoc, docs, secrets, plains, logs, behaviours } from './classes.js';

// The client tests seed their own documents and read what the server stored.
Meteor.publish('softremoveTest', function (id) {
	return [docs.find({ _id: id }), secrets.find({ _id: id })];
});
Meteor.methods({
	async 'softremoveTest.seed'(name, values) {
		const collection = { docs, secrets }[name].rawCollection();
		await collection.deleteMany({ _id: values._id });
		await collection.insertOne(values);
	},
	'softremoveTest.stored'(name, id) {
		return { docs, secrets }[name].rawCollection().findOne({ _id: id });
	},
	'softremoveTest.hasFibers'() {
		return !Meteor.isFibersDisabled;
	},
});

const stored = (id, collection = docs) => collection.rawCollection().findOne({ _id: id });

async function seed(id, values = {}, Class = SoftDoc, collection = docs) {
	await collection.rawCollection().deleteMany({ _id: id });
	await collection.rawCollection().insertOne({ _id: id, title: 'first', removed: false, ...values });
	behaviours[id] = {};
	logs[id] = [];
	return Class.findOneAsync(id);
}

testCase('softremove - server - softRemoveAsync stores the flag before it resolves', async () => {
	const doc = await seed('s-remove', { count: 1 });
	equal(await doc.softRemoveAsync(), 1);
	const raw = await stored('s-remove');
	equal(raw.removed, true);
	ok(raw.removedAt instanceof Date, 'removedAt is a date');
	equal(raw.count, 1);
	ok(!(await SoftDoc.findOneAsync('s-remove')), 'the class no longer finds it');
	equal(logs['s-remove'], [
		'beforeSoftRemove start', 'beforeSoftRemove end',
		'afterSoftRemove start', 'afterSoftRemove end',
	]);
});

testCase('softremove - server - softRestoreAsync restores', async () => {
	const doc = await seed('s-restore', { removed: true, removedAt: new Date() }).then(
		() => new SoftDoc({ _id: 's-restore', title: 'first', _isNew: false }),
	);
	equal(await doc.softRestoreAsync(), 1);
	const raw = await stored('s-restore');
	equal(raw.removed, false);
	ok(!('removedAt' in raw), 'removedAt is unset');
	ok(await SoftDoc.findOneAsync('s-restore'), 'the class finds it again');
	equal(logs['s-restore'], [
		'beforeSoftRestore start', 'beforeSoftRestore end',
		'afterSoftRestore start', 'afterSoftRestore end',
	]);
});

testCase('softremove - server - changes, also from an async hook and nested ones, are stored', async () => {
	const doc = await seed('s-changes', { child: { name: 'kid' } });
	doc.count = 5;
	behaviours['s-changes'].beforeSoftRemove = (e) => {
		e.currentTarget.title = 'from hook';
	};
	await doc.softRemoveAsync();
	const raw = await stored('s-changes');
	equal([raw.title, raw.count, raw.removed], ['from hook', 5, true]);
	equal(logs['s-changes'].slice(0, 4), [
		'beforeSoftRemove start', 'beforeSoftRemove end',
		'child.beforeSoftRemove start', 'child.beforeSoftRemove end',
	]);
});

testCase('softremove - server - preventDefault after an await cancels', async () => {
	const doc = await seed('s-prevent');
	behaviours['s-prevent'].beforeSoftRemove = (e) => e.preventDefault();
	equal((await rejection(doc.softRemoveAsync())).error, 'prevented');
	equal((await stored('s-prevent')).removed, false);

	await docs.rawCollection().updateOne({ _id: 's-prevent' }, { $set: { removed: true } });
	behaviours['s-prevent'].beforeSoftRestore = (e) => e.preventDefault();
	equal((await rejection(doc.softRestoreAsync())).error, 'prevented');
	equal((await stored('s-prevent')).removed, true);
});

testCase('softremove - server - a rejected hook rejects the call', async () => {
	const doc = await seed('s-reject');
	behaviours['s-reject'].beforeSoftRemove = () => {
		throw new Error('hook failed');
	};
	equal((await rejection(doc.softRemoveAsync())).message, 'hook failed');
	equal((await stored('s-reject')).removed, false);

	behaviours['s-reject'].beforeSoftRemove = undefined;
	behaviours['s-reject'].afterSoftRemove = () => {
		throw new Error('after failed');
	};
	equal((await rejection(doc.softRemoveAsync())).message, 'after failed');
	equal((await stored('s-reject')).removed, true);
});

testCase('softremove - server - a new document is not written', async () => {
	const doc = new SoftDoc({ title: 'new' });
	equal(await doc.softRemoveAsync(), 0);
	equal(await doc.softRestoreAsync(), 0);
});

testCase('softremove - server - a secured class may be written by the server', async () => {
	const doc = await seed('s-secret', {}, SecretDoc, secrets);
	equal(await doc.softRemoveAsync(), 1);
	equal((await stored('s-secret', secrets)).removed, true);
});

testCase('softremove - server - options', async () => {
	const doc = await seed('s-plain', { gone: false }, PlainDoc, plains);
	await doc.softRemoveAsync();
	let raw = await stored('s-plain', plains);
	equal(raw.gone, true);
	ok(!('removedAt' in raw), 'no removedAt field');
	await doc.softRestoreAsync();
	raw = await stored('s-plain', plains);
	equal(raw.gone, false);
});

// Apps still on Meteor 2 use the sync API, which must keep working there.
if (!Meteor.isFibersDisabled) {
	testCase('softremove - server - sync softRemove and softRestore', async () => {
		const doc = await seed('s-sync');
		equal(doc.softRemove(), 1);
		equal(docs.findOne('s-sync').removed, true);
		equal(doc.softRestore(), 1);
		equal(docs.findOne('s-sync').removed, false);
	});
}
