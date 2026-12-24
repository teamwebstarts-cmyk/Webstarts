import fs from 'fs';
import path from 'path';

export function getHtmlFiles() {
  const files = [
    'index.html',
    'blog.html',
    'pages/project.html',
    'pages/project-detail.html',
    'pages/privacy-policy.html',
    'pages/terms-of-service.html',
  ];

  for (const dir of ['blog', 'pages/case-studies']) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (name.endsWith('.html')) files.push(path.join(dir, name));
    }
  }

  return files;
}
