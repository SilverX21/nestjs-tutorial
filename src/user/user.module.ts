import { Module } from '@nestjs/common';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { UsersLogger } from './user.logger';

//This is the module, and it's purpose is to group together related components, services, and controllers. In this case, we are grouping together the UserController and UserService, which are related to user management. The module is then imported into the main application module (app.module.ts) to make it available throughout the application.
@Module({
  controllers: [UserController],
  providers: [UserService, UsersLogger],
})
export class UserModule {}
