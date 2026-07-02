// src/store/store.ts
import { configureStore } from '@reduxjs/toolkit';
import { tasksReducer } from './tasksSlice';
import { tasksApi } from './tasksApi';

export function makeStore() {
  return configureStore({
    reducer: {
      tasks: tasksReducer,
      [tasksApi.reducerPath]: tasksApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(tasksApi.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
