import { Megaphone } from 'lucide-react';
import { Link } from 'react-router';

import { FullPageState } from '@/components/common/states';
import { Button } from '@/components/ui/button';

/** A later wizard step opened without a draft booking. */
export function NoDraft() {
  return (
    <FullPageState
      icon={Megaphone}
      title="Start with the objective"
      text="Each booking starts with what the ad is for and who should see it."
      action={
        <Button asChild>
          <Link to="/ads/book">Book an ad slot</Link>
        </Button>
      }
    />
  );
}
