Package.describe({
  name: 'settlin:vermongo',
  version: '2.1.0',
  summary: 'Add versions to your documents. Implementing vermongo. Automatic versioning of collection documents',
  git: 'https://github.com/settlin/monorepo.git',
  documentation: 'README.md'
});

Package.onUse(function(api) {
	api.versionsFrom(['1.4', '2.3', '3.0']);
  api.addFiles('vermongo.js');
  api.use([
    'mongo',
    'ecmascript',
    // 1.x on Meteor 2, 2.x on Meteor 3; vermongo() checks the pair
    'matb33:collection-hooks@1.1.0 || 2.0.0',
    'dburles:collection-helpers@1.1.0 || 2.0.0'
  ]);

  api.export('Vermongo'); // necessary ?
});

Package.onTest(function(api) {
  api.versionsFrom(['1.4', '2.3', '3.0']);
  api.use(['tinytest', 'ecmascript', 'mongo', 'random', 'ddp', 'accounts-base', 'settlin:vermongo']);
  api.use(['matb33:collection-hooks', 'dburles:collection-helpers']);
  // CI picks the collection-hooks release under test
  if (process.env.HOOKS_VERSION) api.use(`matb33:collection-hooks@=${process.env.HOOKS_VERSION}`);

  api.addFiles('tests/server.js', 'server');
  api.addFiles('tests/client.js', 'client');
});
