import { Class } from 'meteor/settlin:astronomy';
import { Mongo } from 'meteor/mongo';
import 'meteor/settlin:astronomy-meta-behavior-mv3';
import { sleep } from './harness.js';

// Named collections are stored in MongoDB. In-memory collections accept sync
// calls even on a Meteor 3 server, so they would hide mistakes.
export const docs = new Mongo.Collection('meta_test');
export const renamed = new Mongo.Collection('meta_renamed_test');

export const MetaDoc = Class.create({
	name: 'MetaDoc',
	collection: docs,
	secured: false,
	fields: { title: String },
	behaviors: { meta: {} },
	events: {
		// makes the behavior's handlers run after an await on the async writes
		beforeSave: async () => sleep(5),
	},
});

export const RenamedDoc = Class.create({
	name: 'RenamedDoc',
	collection: renamed,
	secured: false,
	fields: { title: String },
	behaviors: {
		meta: { createdAtFieldName: 'made', hasCreatedByField: false, hasUpdatedByField: false },
	},
});
