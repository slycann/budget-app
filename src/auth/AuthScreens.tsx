import { useState } from 'react';
import { forgetPerson, readPeople } from '../lib/people';
import { clearPendingCode, readPendingCode } from '../lib/pendingCode';
import SignIn from '../pages/SignIn';
import { useAuthActions, useFaceIdAvailable } from './authActions';
import { useSession } from './sessionContext';

/** The sign-in screen, wired to the real account. */
export function AuthScreen({ inviteToken }: { inviteToken?: string }) {
  const { linkError } = useSession();
  const actions = useAuthActions();
  const faceIdAvailable = useFaceIdAvailable();
  const [, setRevision] = useState(0); // bumped to re-read the people list after removing someone

  return (
    <SignIn
      people={readPeople()}
      actions={actions}
      faceIdAvailable={faceIdAvailable}
      inviteToken={inviteToken}
      linkError={linkError}
      pendingEmail={readPendingCode()}
      onCancelCode={clearPendingCode}
      onForget={(userId) => {
        forgetPerson(userId);
        setRevision((n) => n + 1);
      }}
    />
  );
}
