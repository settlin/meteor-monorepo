import {Meteor} from 'meteor/meteor';
import {Random} from 'meteor/random';

import {Allowed, supported, addAsync} from './common';

const call = (method, ...args) => new Promise((resolve, reject) => {
	Meteor.call(method, ...args, (error, result) => (error ? reject(error) : resolve(result)));
});
// On Meteor 3 the client's async methods are the hooked ones.
const write = (operation, ...args) => {
	if (Meteor.isFibersDisabled) return Allowed[`${operation}Async`](...args);
	return new Promise((resolve, reject) => {
		Allowed[operation](...args, (error, result) => (error ? reject(error) : resolve(result)));
	});
};

if (supported) {
	addAsync('client writes are versioned by the server', async test => {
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
}
