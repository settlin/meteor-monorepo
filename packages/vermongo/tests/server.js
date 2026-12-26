// These tests describe what the package does on Meteor 2 with matb33:collection-hooks 1.x.
// The same assertions must hold on Meteor 3, so change them only on purpose.
import {Meteor} from 'meteor/meteor';
import {Mongo} from 'meteor/mongo';
import {Random} from 'meteor/random';
import {DDP} from 'meteor/ddp';

import {Allowed, supported, addAsync} from './common';

const name = () => `vm_${Random.id()}`;
const make = (options, collection = new Mongo.Collection(name())) => (options === undefined ? collection.vermongo() : collection.vermongo(options));
const history = (collection, ref) => collection.getVersionCollection().find(ref ? {ref} : {}, {sort: {_version: 1}, transform: null}).fetchAsync();
const raw = (collection, _id) => collection.findOneAsync({_id}, {transform: null});
const without = (object, ...keys) => Object.keys(object).reduce((result, key) => (keys.includes(key) ? result : {...result, [key]: object[key]}), {});
const asUser = (userId, fn) => (DDP._CurrentMethodInvocation || DDP._CurrentInvocation).withValue({userId}, fn);
const failure = async fn => {
	try {
		await fn();
	} catch (error) {
		return error;
	}
	return undefined;
};
const breakHistory = collection => collection.getVersionCollection().before.insert(() => {
	throw new Error('cannot save version');
});
const pause = ms => new Promise(resolve => Meteor.setTimeout(resolve, ms));

if (!supported) {
	addAsync('refuses a collection-hooks release that cannot version writes', async test => {
		test.throws(() => new Mongo.Collection(name()).vermongo(), /collection-hooks/);
	});
} else {
	Allowed.vermongo({timestamps: true, userId: 'modifierId'});
	// Meteor 2 rejects the Async keys
	const keys = Meteor.isFibersDisabled ? ['insertAsync', 'updateAsync', 'removeAsync'] : ['insert', 'update', 'remove'];
	Allowed.allow(Object.fromEntries(keys.map(key => [key, () => true])));

	addAsync('insert sets _version and nothing else by default', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({title: 'a'});
		test.equal(await raw(Docs, _id), {_id, title: 'a', _version: 1});
		test.equal(await history(Docs), []);
	});

	addAsync('insert overwrites a supplied _version', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({_version: 9});
		test.equal(await raw(Docs, _id), {_id, _version: 1});
	});

	addAsync('timestamps: both set on insert, supplied values kept', async test => {
		const Docs = make({timestamps: true});
		const first = await raw(Docs, await Docs.insertAsync({title: 'a'}));
		test.instanceOf(first.createdAt, Date);
		test.equal(first.modifiedAt, first.createdAt);
		const old = new Date(2000, 0, 1);
		const second = await raw(Docs, await Docs.insertAsync({createdAt: old, modifiedAt: old}));
		test.equal([second.createdAt, second.modifiedAt], [old, old]);
	});

	addAsync('timestamps: custom field names', async test => {
		const Docs = make({timestamps: true, createdAt: 'madeAt', modifiedAt: 'updatedAt'});
		const _id = await Docs.insertAsync({});
		const before = await raw(Docs, _id);
		test.equal(Object.keys(before).sort(), ['_id', '_version', 'madeAt', 'updatedAt']);
		await pause(5);
		await Docs.updateAsync(_id, {$set: {a: 1}});
		const after = await raw(Docs, _id);
		test.equal(after.madeAt, before.madeAt);
		test.isTrue(after.updatedAt > before.updatedAt);
	});

	addAsync('userId option: filled from the invocation only when the document has none', async test => {
		const Docs = make({userId: 'modifierId'});
		const none = await Docs.insertAsync({});
		test.equal((await raw(Docs, none)).modifierId, undefined);
		const _id = await asUser('u1', () => Docs.insertAsync({}));
		test.equal((await raw(Docs, _id)).modifierId, 'u1');
		// an existing value is never replaced on update
		await asUser('u2', () => Docs.updateAsync(_id, {$set: {a: 1}}));
		test.equal((await raw(Docs, _id)).modifierId, 'u1');
		await asUser('u2', () => Docs.updateAsync(none, {$set: {a: 1}}));
		test.equal((await raw(Docs, none)).modifierId, 'u2');
		await asUser('u3', () => Docs.removeAsync(none));
		test.equal((await history(Docs, none)).map(v => v.modifierId), [undefined, 'u2', 'u2']);
	});

	addAsync('update stores the previous document before it resolves', async test => {
		const Docs = make({timestamps: true});
		const _id = await Docs.insertAsync({title: 'a', nested: {list: [1, 2]}});
		const before = await raw(Docs, _id);
		await pause(5);
		const modifier = {$set: {title: 'b'}};
		test.equal(await Docs.updateAsync({_id}, modifier), 1);
		const [version, ...rest] = await history(Docs);
		test.equal(rest, []);
		test.equal(without(version, '_id'), {...without(before, '_id'), ref: _id});
		test.notEqual(version._id, _id);
		const after = await raw(Docs, _id);
		test.equal(without(after, 'modifiedAt'), {...without(before, 'modifiedAt'), title: 'b', _version: 2});
		test.isTrue(after.modifiedAt > before.modifiedAt);
		// the caller's modifier is changed in place
		test.equal(modifier.$set._version, 2);
		test.equal(modifier.$set.modifiedAt, after.modifiedAt);
	});

	addAsync('update versions a document that was never versioned', async test => {
		const Docs = new Mongo.Collection(name());
		const _id = await Docs.insertAsync({title: 'a'});
		make(undefined, Docs);
		await Docs.updateAsync(_id, {$inc: {count: 1}});
		test.equal((await history(Docs)).map(v => without(v, '_id')), [{title: 'a', _version: 1, ref: _id}]);
		test.equal(await raw(Docs, _id), {_id, title: 'a', count: 1, _version: 2});
	});

	addAsync('ignoredFields: no version when only they change', async test => {
		const Docs = make({timestamps: true, ignoredFields: ['rank', 'stats']});
		const _id = await Docs.insertAsync({rank: 1});
		const before = await raw(Docs, _id);
		await Docs.updateAsync(_id, {$set: {rank: 2, 'stats.views': 1}});
		test.equal(await history(Docs), []);
		test.equal(await raw(Docs, _id), {...before, rank: 2, stats: {views: 1}});
		await Docs.updateAsync(_id, {$set: {rank: 3, title: 'b'}});
		test.equal((await history(Docs)).length, 1);
		test.equal((await raw(Docs, _id))._version, 2);
	});

	addAsync('update without a match stores nothing', async test => {
		const Docs = make();
		await Docs.insertAsync({a: 1});
		test.equal(await Docs.updateAsync({a: 2}, {$set: {b: 1}}), 0);
		test.equal(await Docs.updateAsync('missing', {$set: {b: 1}}), 0);
		test.equal(await history(Docs), []);
	});

	addAsync('update without multi versions one document', async test => {
		const Docs = make();
		await Docs.insertAsync({group: 1});
		await Docs.insertAsync({group: 1});
		test.equal(await Docs.updateAsync({group: 1}, {$set: {b: 1}}), 1);
		test.equal((await history(Docs)).length, 1);
	});

	addAsync('multi update versions each document and gives all the last one\'s next number', async test => {
		const Docs = make();
		const a = await Docs.insertAsync({_id: 'a', group: 1});
		const b = await Docs.insertAsync({_id: 'b', group: 1});
		await Docs.updateAsync(b, {$set: {x: 1}});
		await Docs.updateAsync(b, {$set: {x: 2}});
		test.equal(await Docs.updateAsync({group: 1}, {$set: {y: 1}}, {multi: true}), 2);
		test.equal((await history(Docs, a)).map(v => v._version), [1]);
		test.equal((await history(Docs, b)).map(v => v._version), [1, 2, 3]);
		// one modifier is shared by all documents, so the last document wins
		test.equal([(await raw(Docs, a))._version, (await raw(Docs, b))._version], [4, 4]);
	});

	addAsync('concurrent updates each store a version', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({});
		await Promise.all([1, 2, 3, 4, 5].map(n => Docs.updateAsync(_id, {$push: {list: n}})));
		const versions = await history(Docs, _id);
		test.equal(versions.length, 5);
		const {_version, list} = await raw(Docs, _id);
		test.equal(list.length, 5);
		test.isTrue(_version >= 2 && _version <= 6, `_version ${_version}`);
	});

	addAsync('upsert does not version', async test => {
		const Docs = make({timestamps: true});
		const _id = await Docs.insertAsync({key: 1});
		const before = await raw(Docs, _id);
		await Docs.upsertAsync({key: 1}, {$set: {a: 1}});
		const {insertedId} = await Docs.upsertAsync({key: 2}, {$set: {a: 1}});
		test.equal(await history(Docs), []);
		test.equal(await raw(Docs, _id), {...before, a: 1});
		test.equal(await raw(Docs, insertedId), {_id: insertedId, key: 2, a: 1});
	});

	addAsync('update with upsert: true versions a match and not an insert', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({key: 1});
		await Docs.updateAsync({key: 1}, {$set: {a: 1}}, {upsert: true});
		await Docs.updateAsync({key: 2}, {$set: {a: 1}}, {upsert: true});
		test.equal((await history(Docs)).map(v => v.ref), [_id]);
		test.equal(without(await Docs.findOneAsync({key: 2}, {transform: null}), '_id'), {key: 2, a: 1});
	});

	addAsync('replacement document: stores a version, then fails on the added $set', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({title: 'a'});
		const error = await failure(() => Docs.updateAsync(_id, {title: 'b'}));
		test.matches(error.message, /both modifier and non-modifier/);
		test.equal(await raw(Docs, _id), {_id, title: 'a', _version: 1});
		test.equal((await history(Docs)).length, 1);
	});

	addAsync('pipeline update: stores a version, then is rejected', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({title: 'a'});
		const error = await failure(() => Docs.updateAsync(_id, [{$set: {title: 'b'}}]));
		test.matches(error.message, /Only plain objects/);
		test.equal(await raw(Docs, _id), {_id, title: 'a', _version: 1});
		test.equal((await history(Docs)).length, 1);
	});

	addAsync('remove stores the document and a deleted marker', async test => {
		const Docs = make({timestamps: true});
		const _id = await Docs.insertAsync({title: 'a'});
		const before = await raw(Docs, _id);
		await pause(5);
		test.equal(await Docs.removeAsync(_id), 1);
		const [last, marker] = await history(Docs);
		test.equal(without(last, '_id'), {...without(before, '_id'), ref: _id});
		test.equal(without(marker, '_id', 'modifiedAt'), {...without(before, '_id', 'modifiedAt'), ref: _id, _version: 2, _deleted: true});
		test.isTrue(marker.modifiedAt > before.modifiedAt);
		test.equal(await raw(Docs, _id), undefined);
	});

	addAsync('remove versions every matching document, and nothing without a match', async test => {
		const Docs = make();
		await Docs.insertAsync({group: 1});
		await Docs.insertAsync({group: 1});
		test.equal(await Docs.removeAsync({group: 2}), 0);
		test.equal(await history(Docs), []);
		test.equal(await Docs.removeAsync({group: 1}), 2);
		test.equal((await history(Docs)).length, 4);
	});

	addAsync('a failure to save the version rejects the update and leaves the document', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({title: 'a'});
		breakHistory(Docs);
		const error = await failure(() => Docs.updateAsync(_id, {$set: {title: 'b'}}));
		test.equal(error.message, 'cannot save version');
		test.equal(await raw(Docs, _id), {_id, title: 'a', _version: 1});
	});

	addAsync('a failure to save the version rejects the remove and leaves the document', async test => {
		const Docs = make();
		const _id = await Docs.insertAsync({title: 'a'});
		breakHistory(Docs);
		const error = await failure(() => Docs.removeAsync(_id));
		test.equal(error.message, 'cannot save version');
		test.equal(await raw(Docs, _id), {_id, title: 'a', _version: 1});
	});

	addAsync('vermongoOffOnce skips the next write only', async test => {
		const Docs = make();
		Docs.vermongoOffOnce();
		const _id = await Docs.insertAsync({});
		test.equal(await raw(Docs, _id), {_id});
		Docs.vermongoOffOnce();
		await Docs.updateAsync(_id, {$set: {a: 1}});
		test.equal(await history(Docs), []);
		await Docs.updateAsync(_id, {$set: {a: 2}});
		test.equal((await history(Docs)).length, 1);
		Docs.vermongoOffOnce();
		await Docs.removeAsync(_id);
		test.equal((await history(Docs)).length, 1);
	});

	addAsync('direct async methods bypass versioning', async test => {
		const Docs = make();
		// added in collection-hooks 1.3
		if (!Docs.direct.insertAsync) return;
		const _id = await Docs.direct.insertAsync({});
		await Docs.direct.updateAsync(_id, {$set: {a: 1}});
		test.equal(await raw(Docs, _id), {_id, a: 1});
		await Docs.direct.removeAsync(_id);
		test.equal(await history(Docs), []);
	});

	addAsync('other hooks keep their order and see the versioned write', async test => {
		const Docs = new Mongo.Collection(name());
		const log = [];
		Docs.before.update((userId, doc, fields, modifier) => { log.push(['before, registered first', modifier.$set._version]); });
		make(undefined, Docs);
		Docs.getVersionCollection().before.insert(() => { log.push(['save']); });
		Docs.before.update((userId, doc, fields, modifier) => { log.push(['before, registered later', modifier.$set._version]); });
		Docs.after.update(function after(userId, doc) { log.push(['after', this.previous._version, doc._version]); });
		const _id = await Docs.insertAsync({});
		await Docs.updateAsync(_id, {$set: {a: 1}});
		test.equal(log, [['before, registered first', undefined], ['save'], ['before, registered later', 2], ['after', 1, 2]]);
	});

	addAsync('versions() returns the history, newest first, next to other helpers', async test => {
		const Docs = make();
		Docs.helpers({label() { return `${this.title}!`; }});
		const _id = await Docs.insertAsync({title: 'a'});
		await Docs.updateAsync(_id, {$set: {title: 'b'}});
		await Docs.updateAsync(_id, {$set: {title: 'c'}});
		const doc = await Docs.findOneAsync(_id);
		test.equal(doc.label(), 'c!');
		test.equal((await doc.versions().fetchAsync()).map(v => [v.title, v._version]), [['b', 2], ['a', 1]]);
		// fetched documents are stored without their helpers
		test.equal(Object.keys((await history(Docs))[0]).sort(), ['_id', '_version', 'ref', 'title']);
	});

	addAsync('collectionName takes a collection for the history', async test => {
		const Versions = new Mongo.Collection(name());
		const Docs = make({collectionName: Versions});
		test.isTrue(Docs.getVersionCollection() === Versions);
		const _id = await Docs.insertAsync({});
		await Docs.updateAsync(_id, {$set: {a: 1}});
		test.equal((await Versions.find().fetchAsync()).length, 1);
	});

	addAsync('the default history collection is <name>.vermongo', async test => {
		const collectionName = name();
		const Docs = make(undefined, new Mongo.Collection(collectionName));
		test.equal(Docs.getVersionCollection()._name, `${collectionName}.vermongo`);
	});

	addAsync('Meteor.users can be versioned', async test => {
		Meteor.users.vermongo({ignoredFields: ['lastActiveAt', 'services.resume']});
		const _id = await Meteor.users.insertAsync({_id: Random.id(), profile: {a: 1}});
		await Meteor.users.updateAsync(_id, {$set: {lastActiveAt: 1}});
		test.equal(await history(Meteor.users, _id), []);
		await Meteor.users.updateAsync(_id, {$set: {'profile.a': 2}});
		test.equal((await history(Meteor.users, _id)).map(v => v.profile), [{a: 1}]);
	});

	Meteor.methods({
		async 'vermongoTest.login'() {
			this.setUserId('client-user');
		},
		async 'vermongoTest.read'(_id) {
			return {doc: await raw(Allowed, _id), versions: await history(Allowed, _id)};
		},
	});

	if (!Meteor.isFibersDisabled) {
		addAsync('sync methods version the same way', async test => {
			const Docs = make({timestamps: true});
			const _id = Docs.insert({title: 'a'});
			Docs.update(_id, {$set: {title: 'b'}});
			test.equal(Docs.findOne(_id, {transform: null})._version, 2);
			Docs.remove(_id);
			test.equal((await history(Docs)).map(v => [v.title, v._version, Boolean(v._deleted)]), [['a', 1, false], ['b', 2, false], ['b', 3, true]]);
		});

		addAsync('sync callbacks receive the version error', async test => {
			const Docs = make();
			const _id = Docs.insert({});
			breakHistory(Docs);
			const error = await new Promise(resolve => Docs.update(_id, {$set: {a: 1}}, resolve));
			test.equal(error.message, 'cannot save version');
			const removeError = await new Promise(resolve => Docs.remove(_id, resolve));
			test.equal(removeError.message, 'cannot save version');
			test.throws(() => Docs.update(_id, {$set: {a: 1}}), 'cannot save version');
			test.equal(Docs.findOne(_id, {transform: null}), {_id, _version: 1});
		});
	}
}
