import { refreshExisting } from './refreshExistingData';

refreshExisting(['open1999']).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
