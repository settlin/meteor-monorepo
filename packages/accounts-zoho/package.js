Package.describe({
	name: 'settlin:accounts-zoho',
  summary: "Login service for Zoho accounts",
  version: "1.1.0",
});

Package.onUse(api => {
  api.versionsFrom(['1.4', '2.3', '3.0']);
	
	api.use(['ecmascript']);
  api.use('accounts-base', ['client', 'server']);
  api.imply('accounts-base', ['client', 'server']);
  api.use('accounts-oauth', ['client', 'server']);

  api.use('oauth2', ['client', 'server']);
  api.use('oauth', ['client', 'server']);
  api.use('fetch@0.1.1', ['server'], );
  api.use('service-configuration');
  api.use('random', 'client');
	api.addFiles('client.js', 'client');
	api.addFiles('server.js', 'server');
});

Package.onTest(api => {
  api.versionsFrom(['1.4', '2.3', '3.0']);

  api.use(['tinytest', 'ecmascript', 'random', 'settlin:accounts-zoho']);
  api.use(['accounts-base', 'oauth', 'service-configuration', 'fetch']);

  api.addFiles('tests/server.js', 'server');
  api.addFiles('tests/client.js', 'client');
});
