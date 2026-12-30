import { SetMetadata } from '@nestjs/common';

export const RESPONSE_MESSAGE = 'responseMessage';
/** Sets `message` in the success response. */
export const ResponseMessage = (message: string) => SetMetadata(RESPONSE_MESSAGE, message);
