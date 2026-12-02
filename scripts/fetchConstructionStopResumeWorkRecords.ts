import { refreshExisting } from './refreshExistingData';

refreshExisting(['stopResume']).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
