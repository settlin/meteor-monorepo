Package.describe({
	name: 'settlin:astronomy-meta-behavior-mv3',
	version: '3.0.0',
	summary: 'Meta behavior for Meteor Astronomy',
	git: 'https://github.com/settlin/meteor-monorepo.git'
});

Package.onUse(function(api) {
	api.versionsFrom('1.3');

	api.use([
		'ecmascript',
		'es5-shim',
		'settlin:astronomy@2.0.0'
	], ['client', 'server']);

	api.mainModule('lib/main.js', ['client', 'server'], {lazy: true});
});
