import { Meteor } from 'meteor/meteor';
import { testCase, ok, equal } from './harness.js';
import { MetaDoc } from './classes.js';

const call = (name, ...args) => new Promise((resolve, reject) => {
	Meteor.call(name, ...args, (error, result) => (error ? reject(error) : resolve(result)));
});

testCase('meta - client - the user id is kept across an await on the server', async () => {
	const { created, updated } = await call('metaTest.write', 'u1');
	equal([created.createdBy, created.updatedBy], ['u1', 'u1']);
	equal([updated.createdBy, updated.updatedBy], ['u1', 'u1-editor']);
});

testCase('meta - client - saveAsync sets the fields', async () => {
	const doc = new MetaDoc({ title: 'from client' });
	const id = await doc.saveAsync();
	// astronomy does not copy the fields back to this object, so read what was stored
	const raw = await call('metaTest.stored', id);
	ok(raw.createdAt instanceof Date && raw.updatedAt instanceof Date, 'dates are set');
});
