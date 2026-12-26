import {Meteor} from 'meteor/meteor';
import {Mongo} from 'meteor/mongo';
import {Random} from 'meteor/random';

import {Allowed, supported, addAsync} from './common';

const call = (method, ...args) => new Promise((resolve, reject) => {
	Meteor.call(method, ...args, (error, result) => (error ? reject(error) : resolve(result)));
});
const sync = (operation, ...args) => new Promise((resolve, reject) => {
	Allowed[operation](...args, (error, result) => (error ? reject(error) : resolve(result)));
});
const async = (operation, ...args) => Allowed[`${operation}Async`](...args);
// Meteor 3 keeps the sync methods on the client, so both styles must end up versioned.
const styles = Meteor.isFibersDisabled ? {sync, async} : {sync};

if (supported) Object.entries(styles).forEach(([style, write]) => {
	addAsync(`client ${style} writes are versioned by the server`, async test => {
		await call('vermongoTest.login');
		const _id = Random.id();
		await write('insert', {_id, title: 'a'});
		await write('update', _id, {$set: {title: 'b'}});
		const changed = await call('vermongoTest.read', _id);
		test.equal(changed.doc._version, 2);
		test.equal(changed.doc.modifierId, 'client-user');
		test.instanceOf(changed.doc.createdAt, Date);
		test.equal(changed.versions.map(v => [v.title, v._version]), [['a', 1]]);
		await write('remove', _id);
		const removed = await call('vermongoTest.read', _id);
		test.equal(removed.versions.map(v => [v.title, v._version, Boolean(v._deleted)]), [['a', 1, false], ['b', 2, false], ['b', 3, true]]);
	});
});

if (supported) {
	// a local collection has no server, so only the client's own hooks can version it
	const local = () => new Mongo.Collection(null).vermongo({collectionName: new Mongo.Collection(null)});

	Tinytest.add('vermongo - client sync writes run the hooks on Meteor 2 only', test => {
		const Docs = local();
		const _id = Docs.insert({a: 1});
		Docs.update(_id, {$set: {a: 2}});
		test.equal(Docs.findOne(_id, {transform: null})._version, Meteor.isFibersDisabled ? undefined : 2);
	});

	addAsync('client async writes run the hooks', async test => {
		const Docs = local();
		const _id = await Docs.insertAsync({a: 1});
		await Docs.updateAsync(_id, {$set: {a: 2}});
		test.equal((await Docs.findOneAsync(_id, {transform: null}))._version, 2);
	});
}
