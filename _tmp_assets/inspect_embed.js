const fs = require('fs');

for (const file of process.argv.slice(2)) {
  const content = fs.readFileSync(file, 'utf8');
  console.log('FILE:', file, 'length:', content.length);
  console.log('  PolarisErrorRoute:', content.includes('PolarisErrorRoute'));
  console.log('  httpErrorPage:', content.includes('httpErrorPage'));
  const usernameMatches = [...content.matchAll(/"username":"([^"]+)"/g)].map((m) => m[1]);
  console.log('  usernames:', [...new Set(usernameMatches)].slice(0, 20));
  const fullNameMatches = [...content.matchAll(/"full_name":"([^"]+)"/g)].map((m) => m[1]);
  console.log('  full_name:', [...new Set(fullNameMatches)].slice(0, 10));
  const bioMatches = [...content.matchAll(/"biography":"([^"]*)"/g)].map((m) => m[1]);
  console.log('  biography:', [...new Set(bioMatches)].slice(0, 10));
  const categoryMatches = [...content.matchAll(/"category_name":"([^"]+)"/g)].map((m) => m[1]);
  console.log('  category_name:', [...new Set(categoryMatches)].slice(0, 10));
  const businessCategoryMatches = [...content.matchAll(/"business_category_name":"([^"]+)"/g)].map((m) => m[1]);
  console.log('  business_category_name:', [...new Set(businessCategoryMatches)].slice(0, 10));
  const externalUrlMatches = [...content.matchAll(/"external_url":"([^"]*)"/g)].map((m) => m[1]);
  console.log('  external_url:', [...new Set(externalUrlMatches)].slice(0, 10));
  const followerMatches = [...content.matchAll(/"edge_followed_by":\{"count":(\d+)/g)].map((m) => m[1]);
  console.log('  follower counts:', [...new Set(followerMatches)].slice(0, 10));
  const titleMatches = [...content.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1]);
  console.log('  title:', titleMatches.slice(0, 5));
  const picMatches = [...content.matchAll(/"profile_pic_url":"([^"]+)"/g)].map((m) => m[1].slice(0, 160));
  console.log('  profile_pic_url:', [...new Set(picMatches)].slice(0, 3));
}
