import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RoleGuard } from '../guards/role.guard';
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
  getUserById(@Param('id', ParseIntPipe) id: number): unknown {
    //we can use Pipes to validate and transform the incoming request parameters. In this case, we are using the ParseIntPipe to ensure that the id parameter is a valid integer. If the id is not a valid integer, NestJS will automatically return a 400 Bad Request response.
    return this.userService.findOneUser(id);
  }

  @Post()
  createUser(@Body() createUserDto: CreateUserDto): unknown {
    return this.userService.createUser(createUserDto);
  }

  @Put(':id')
  updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ): unknown {
    if (!updateUserDto.name || !updateUserDto.email) {
      return { message: 'Name and email are required' };
    }

    return this.userService.updateUser(
      id,
      updateUserDto.name,
      updateUserDto.email,
    );
  }

  @Delete(':id')
  @UseGuards(RoleGuard) // we can use guards to protect routes and restrict access to certain users. In this case, we are using the RoleGuard to restrict access to the deleteUser route to only users with the role of admin. If the user does not have the role of admin, the guard will throw an UnauthorizedException and return a 401 Unauthorized response.
  deleteUser(@Param('id', ParseIntPipe) id: number): unknown {
    return this.userService.deleteUser(id);
  }
}
