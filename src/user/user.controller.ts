import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';

//NestJS uses decorators to defined controllers and routes
// @Get('all') GET for /user/all
// @Get(':id') GET for /user/:id - dynamic route parameter
// @Post() POST for /user
// @Put(':id') PUT for /user/:id
// @Delete(':id') DELETE for /user/:id

//one important thing to note is that @Get('all') should be placed before @Get(':id') because if you place it after, the dynamic route will take precedence and the /user/all route will not work. This will happen for other examples as well, dynamic routes should always be placed after static routes
// dynamic routes -> routes that have parameters on them
// static routes -> routes that don't have parameters on them

export const users = [
  { id: 1, name: `John Cena` },
  { id: 2, name: 'Jane Smith' },
];

@Controller('user') // this is the controller route ->
export class UserController {
  @Get()
  getUsers(@Query('name') name: string) {
    if (name) {
      return users.filter((user) =>
        user.name.toLowerCase().includes(name.toLowerCase()),
      );
    }

    return users;
  }

  //we can also pass params using the @Param decorator, which catches the dynamic route parameter that in this case is the id of the user
  @Get(':id')
  getUserById(@Param('id') id: string) {
    return users.find((user) => user.id === parseInt(id));
  }

  @Post()
  createUser(@Body() user: any) {
    users.push(user);
    return users;
  }
}
