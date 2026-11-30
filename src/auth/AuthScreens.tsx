import { useState } from 'react';
import type { Access } from '../lib/lock';
import { forgetPerson, nameFromEmail, readPeople } from '../lib/people';
import LockScreen from '../pages/LockScreen';
import SetPin from '../pages/SetPin';
import SignIn from '../pages/SignIn';
import { useAuthActions, useFaceIdAvailable } from './authActions';
import { useSession } from './sessionContext';

/** Whichever sign-in screen the current access state calls for, wired to the real account. */
export function AuthScreen({ access, inviteToken }: { access: Exclude<Access, 'loading' | 'open'>; inviteToken?: string }) {
  const { session, linkError, startPinSetup, finishPinSetup } = useSession();
  const actions = useAuthActions();
  const faceIdAvailable = useFaceIdAvailable();
  const [, setRevision] = useState(0); // bumped to re-read the people list after removing someone
  const people = readPeople();

  if (access === 'signed-out' || !session) {
    return (
      <SignIn
        people={people}
        actions={actions}
        faceIdAvailable={faceIdAvailable}
        inviteToken={inviteToken}
        linkError={linkError}
        onForget={(userId) => {
          forgetPerson(userId);
          setRevision((n) => n + 1);
        }}
      />
    );
  }

  const { user } = session;
  const email = user.email ?? '';
  const me = people.find((p) => p.userId === user.id);

  if (access === 'set-pin') {
    return (
      <SetPin
        email={email}
        reset={user.user_metadata?.pin_set === true}
        faceIdAvailable={faceIdAvailable}
        faceIdOn={me?.faceId ?? false}
        actions={actions}
        onStart={startPinSetup}
        onDone={finishPinSetup}
      />
    );
  }

  return (
    <LockScreen
      name={me?.name ?? nameFromEmail(email)}
      email={email}
      faceId={me?.faceId ?? false}
      faceIdAvailable={faceIdAvailable}
      actions={actions}
    />
  );
}
