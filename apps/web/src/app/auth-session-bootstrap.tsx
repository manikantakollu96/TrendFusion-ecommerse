import { useEffect } from 'react';
import { useAppDispatch } from './hooks';
import { sessionCheckFailed, sessionCleared, sessionEstablished } from '@/features/auth/auth.slice';
import { useGetCurrentUserQuery } from '@/features/auth/auth.api';

export function AuthSessionBootstrap() {
  const dispatch = useAppDispatch();
  const { data, error, isSuccess } = useGetCurrentUserQuery();

  useEffect(() => {
    if (isSuccess) {
      if (data?.data.user) dispatch(sessionEstablished(data.data.user));
      else dispatch(sessionCleared());
    }
    else if (error) {
      const status = 'status' in error ? error.status : undefined;
      if (status === 401 || status === 403) dispatch(sessionCleared());
      else dispatch(sessionCheckFailed());
    }
  }, [data, dispatch, error, isSuccess]);

  return null;
}
