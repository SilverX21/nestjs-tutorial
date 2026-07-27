import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UsersLogger } from './user.logger';

interface User {
  id: number;
  name: string;
  email: string;
}

@Injectable() // The @Injectable() decorator marks the class as a provider that can be injected into other classes. In this case, we are injecting the UsersLogger service into the UserService class.
export class UserService {
  constructor(private readonly usersLogger: UsersLogger) {}

  private users: User[] = [
    { id: 1, name: 'John Cena', email: 'john.cena@example.com' },
    { id: 2, name: 'Triple H', email: 'triple.h@example.com' },
  ];

  findAllUsers(name: string = '') {
    this.usersLogger.log(`[LOG] Fetching all users`);

    return this.users.filter((user) =>
      user.name.toLowerCase().includes(name.toLowerCase()),
    );
  }

  findOneUser(id: number) {
    this.usersLogger.log(`[LOG] Fetching user with id: ${id}`);

    const user = this.users.find((user) => user.id === id);

    if (!user) {
      //we can use these types of exceptions to handle errors in a more structured way. In this case we are throwing a NotFoundException, this will return a 404 status code and a message to the client that we are passing to the exception
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }

  createUser(dto: CreateUserDto) {
    this.usersLogger.log(`[LOG] Creating user with name: ${dto.name}`);

    const newUser: User = {
      id: this.users.length + 1,
      ...dto,
    };

    this.users.push(newUser);
    return newUser;
  }

  updateUser(id: number, name: string, email: string) {
    this.usersLogger.log(
      `[LOG] Updating user with id: ${id}, new name: ${name}, new email: ${email}`,
    );

    const userIndex = this.users.findIndex((user) => user.id === id);
    if (userIndex === -1) {
      return { message: 'User not found' };
    }

    this.users[userIndex] = { ...this.users[userIndex], name, email };
    return {
      user: this.users[userIndex],
      message: 'User updated successfully',
    };
  }

  deleteUser(id: number) {
    this.usersLogger.log(`[LOG] Deleting user with id: ${id}`);

    const userIndex = this.users.findIndex((user) => user.id === id);
    if (userIndex === -1) {
      return { message: 'User not found' };
    }

    const deletedUser = this.users.splice(userIndex, 1);
    return {
      user: deletedUser[0],
      message: 'User deleted successfully',
    };
  }
}
