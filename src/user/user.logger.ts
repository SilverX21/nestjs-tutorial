import { Injectable } from '@nestjs/common';

@Injectable()
export class UsersLogger {
  log(message: string) {
    console.log(`[LOG] ${message}`);
  }
}
