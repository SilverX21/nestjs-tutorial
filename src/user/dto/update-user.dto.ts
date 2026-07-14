import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto';

//here we are creating the UpdateUserDto class using the extends keyword. This is because the create and update methods will use the same data structure
//so we can user the PartialType function from NestJS to create the class
export class UpdateUserDto extends PartialType(CreateUserDto) {}
