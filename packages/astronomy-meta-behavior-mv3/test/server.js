import { Meteor } from 'meteor/meteor';
import { testCase, ok, equal, sleep } from './harness.js';
import { MetaDoc, RenamedDoc, docs, renamed } from './classes.js';

const stored = (id, collection = docs) => collection.rawCollection().findOne({ _id: id });

// Each call writes as the given user, in a method invocation of a client.
Meteor.methods({
	'metaTest.stored'(id) {
		return stored(id);
	},
	async 'metaTest.write'(userId) {
		this.setUserId(userId);
		const doc = new MetaDoc({ title: 'by user' });
		const id = await doc.saveAsync();
		const created = await stored(id);
		this.setUserId(`${userId}-editor`);
		doc.title = 'edited';
		await doc.saveAsync();
		return { created, updated: await stored(id) };
	},
});

testCase('meta - server - saveAsync sets the fields, then only the update ones', async () => {
	const doc = new MetaDoc({ title: 'new' });
	const id = await doc.saveAsync();
	const created = await stored(id);
	ok(created.createdAt instanceof Date && created.updatedAt instanceof Date, 'dates are set');
	equal([created.createdBy, created.updatedBy], ['_', '_']);

	await sleep(20);
	doc.title = 'changed';
	await doc.saveAsync();
	const updated = await stored(id);
	equal(updated.createdAt, created.createdAt);
	ok(updated.updatedAt > created.updatedAt, 'updatedAt moved');
});

testCase('meta - server - class writes set the fields', async () => {
	const id = await MetaDoc.insertAsync({ title: 'class' });
	const created = await stored(id);
	ok(created.createdAt instanceof Date, 'insertAsync sets createdAt');

	await sleep(20);
	await MetaDoc.updateAsync(id, { $set: { title: 'updated' } });
	const updated = await stored(id);
	ok(updated.updatedAt > created.updatedAt, 'updateAsync moves updatedAt');

	await sleep(20);
	await MetaDoc.upsertAsync(id, { $set: { title: 'upserted' } });
	ok((await stored(id)).updatedAt > updated.updatedAt, 'upsertAsync moves updatedAt');

	await MetaDoc.upsertAsync('meta-upsert-new', { $set: { title: 'created' } });
	ok((await stored('meta-upsert-new')).createdAt instanceof Date, 'upsertAsync insert sets createdAt');
	await docs.rawCollection().deleteOne({ _id: 'meta-upsert-new' });
});

testCase('meta - server - options', async () => {
	const id = await new RenamedDoc({ title: 'x' }).saveAsync();
	const raw = await stored(id, renamed);
	ok(raw.made instanceof Date, 'renamed field is set');
	ok(!('createdAt' in raw) && !('createdBy' in raw) && !('updatedBy' in raw), 'disabled fields are absent');
});

// Apps still on Meteor 2 use the sync API, which must keep working there.
if (!Meteor.isFibersDisabled) {
	testCase('meta - server - sync save and class update', async () => {
		const doc = new MetaDoc({ title: 'sync' });
		const id = doc.save();
		const created = docs.findOne(id);
		ok(created.createdAt instanceof Date, 'createdAt is set');
		await sleep(20);
		MetaDoc.update(id, { $set: { title: 'changed' } });
		ok(docs.findOne(id).updatedAt > created.updatedAt, 'updatedAt moved');
	});
}
