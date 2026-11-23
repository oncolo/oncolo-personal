const app = require('./app');
const port = process.env.PORT || 4000;
app.listen(port, '0.0.0.0', () => {
  console.log(`\n✓ ONCO Backend is running!`);
  console.log(`  Local:   http://localhost:${port}/api/health`);
  console.log(`  Network: http://192.168.1.16:${port}/api/health\n`);
});
