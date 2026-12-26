import { Class } from 'meteor/settlin:astronomy';
import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import 'meteor/settlin:astronomy-softremove-behavior-mv3';
import { sleep } from './harness.js';

// Named collections are stored in MongoDB. In-memory collections accept sync
// calls even on a Meteor 3 server, so they would hide mistakes.
export const docs = new Mongo.Collection('softremove_test');
export const secrets = new Mongo.Collection('softremove_secret_test');
export const plains = new Mongo.Collection('softremove_plain_test');

// Per document id, because Tinytest runs server and client tests at the same time.
export const logs = {};
// What the handler of a given event does in a test, after its first await.
export const behaviours = {};

const hook = (label) => async (e) => {
	const id = e.target._id;
	(logs[id] = logs[id] || []).push(`${label} start`);
	await sleep(5);
	const behaviour = behaviours[id] && behaviours[id][label];
	if (behaviour) {
		await behaviour(e);
	}
	logs[id].push(`${label} end`);
};

export const SoftChild = Class.create({
	name: 'SoftChild',
	fields: {
		name: { type: String, optional: true },
	},
	events: {
		beforeSoftRemove: hook('child.beforeSoftRemove'),
	},
});

export const SoftDoc = Class.create({
	name: 'SoftDoc',
	collection: docs,
	secured: false,
	fields: {
		title: String,
		count: { type: Number, default: 0 },
		child: { type: SoftChild, optional: true },
	},
	behaviors: {
		softremove: {},
	},
	events: {
		beforeSoftRemove: [
			hook('beforeSoftRemove'),
			// refuses on the server only, after an await
			async (e) => {
				if (Meteor.isServer && e.currentTarget.title === 'refused later') {
					await sleep(5);
					e.preventDefault();
				}
			},
		],
		afterSoftRemove: hook('afterSoftRemove'),
		beforeSoftRestore: hook('beforeSoftRestore'),
		afterSoftRestore: hook('afterSoftRestore'),
	},
});

// Secured, which is the default: the client may not write.
export const SecretDoc = Class.create({
	name: 'SecretDoc',
	collection: secrets,
	fields: { title: String },
	behaviors: { softremove: {} },
});

export const PlainDoc = Class.create({
	name: 'PlainDoc',
	collection: plains,
	secured: false,
	fields: { title: String },
	behaviors: {
		softremove: { removedFieldName: 'gone', hasRemovedAtField: false },
	},
});
