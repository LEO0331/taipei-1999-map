import { refreshExisting } from './refreshExistingData';

refreshExisting(['constructionAudits']).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
