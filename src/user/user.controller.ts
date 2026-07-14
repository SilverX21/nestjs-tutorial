import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserService } from './user.service';

//NestJS uses decorators to defined controllers and routes
// @Get('all') GET for /user/all
// @Get(':id') GET for /user/:id - dynamic route parameter
// @Post() POST for /user
// @Put(':id') PUT for /user/:id
// @Delete(':id') DELETE for /user/:id

//one important thing to note is that @Get('all') should be placed before @Get(':id') because if you place it after, the dynamic route will take precedence and the /user/all route will not work. This will happen for other examples as well, dynamic routes should always be placed after static routes
// dynamic routes -> routes that have parameters on them
// static routes -> routes that don't have parameters on them

@Controller('user') // this is the controller route ->
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  getUsers(@Query('name') name: string): unknown {
    return this.userService.findAllUsers(name);
  }

  //we can also pass params using the @Param decorator, which catches the dynamic route parameter that in this case is the id of the user
  @Get(':id')
  getUserById(@Param('id') id: string): unknown {
    return this.userService.findOneUser(parseInt(id));
  }

  @Post()
  createUser(@Body() createUserDto: CreateUserDto): unknown {
    return this.userService.createUser(createUserDto.name, createUserDto.email);
  }

  @Put(':id')
  updateUser(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
  ): unknown {
    if (!updateUserDto.name || !updateUserDto.email) {
      return { message: 'Name and email are required' };
    }

    return this.userService.updateUser(
      parseInt(id),
      updateUserDto.name,
      updateUserDto.email,
    );
  }

  @Delete(':id')
  deleteUser(@Param('id') id: string): unknown {
    return this.userService.deleteUser(parseInt(id));
  }
}
