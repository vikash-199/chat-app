import mongoose from 'mongoose';

export const dbConnection = () => {
  mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
      console.log('Data base connected');
    })
    .catch((err) => {
      console.log(`Error:${err.message || err}`);
    });
};
