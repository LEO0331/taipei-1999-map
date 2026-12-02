import { refreshExisting } from './refreshExistingData';

refreshExisting(['streetlight']).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
