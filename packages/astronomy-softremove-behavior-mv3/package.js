Package.describe({
  name: 'settlin:astronomy-softremove-behavior-mv3',
  version: '4.0.0',
  summary: 'Soft remove behavior for Meteor Astronomy',
  git: 'https://github.com/settlin/meteor-monorepo.git'
});

Package.onUse(function(api) {
  api.versionsFrom(['2.16', '3.0.4']);

  api.use([
    'ecmascript',
    'es5-shim',
    'check',
    'settlin:astronomy@3.0.0'
  ], ['client', 'server']);

  api.mainModule('lib/main.js', ['client', 'server'], { lazy: true });
});

Package.onTest(function(api) {
  api.versionsFrom(['2.16', '3.0.4']);

  api.use([
    'ecmascript',
    'es5-shim',
    'mongo',
    'ejson',
    'tinytest',
    'meteortesting:mocha@3.2.0',
    'settlin:astronomy',
    'settlin:astronomy-softremove-behavior-mv3'
  ], ['client', 'server']);

  api.addFiles(['test/harness.js', 'test/classes.js'], ['client', 'server']);
  api.addFiles('test/server.js', 'server');
  api.addFiles('test/client.js', 'client');
});
