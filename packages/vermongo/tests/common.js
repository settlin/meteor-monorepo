import {Meteor} from 'meteor/meteor';
import {Mongo} from 'meteor/mongo';

// Client writes go through DDP and allow rules to this collection.
export const Allowed = new Mongo.Collection('vermongo_allowed');

// 2.x of collection-hooks only hooks the async methods: right for Meteor 3, wrong for Meteor 2.
export const supported = (typeof CollectionHooks.defineWrapper === 'function') === Boolean(Meteor.isFibersDisabled);

export const addAsync = (name, fn) => Tinytest.addAsync(`vermongo - ${name}`, (test, done) => {
	fn(test).then(done, error => {
		test.exception(error);
		done();
	});
});
