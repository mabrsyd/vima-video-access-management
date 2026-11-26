import { Request, Response, NextFunction } from 'express';
import { CustomersService } from './customers.service';
import { createCustomerSchema, customerQuerySchema, updateCustomerSchema } from './customers.schema';

export class CustomersController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = customerQuerySchema.parse(req.query);
      const result = await CustomersService.listCustomers(query);
      return res.status(200).json({
        data: result.customers,
        meta: result.meta
      });
    } catch (error) {
      next(error);
    }
  }

  static async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const customer = await CustomersService.getCustomerById(id);
      return res.status(200).json({
        data: customer
      });
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createCustomerSchema.parse(req.body);
      const customer = await CustomersService.createCustomer(validated, req.user!.id);
      return res.status(201).json({
        data: customer
      });
    } catch (error) {
      next(error);
    }
  }

  static async update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const validated = updateCustomerSchema.parse(req.body);
      const customer = await CustomersService.updateCustomer(id, validated, req.user!.id);
      return res.status(200).json({
        data: customer
      });
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const result = await CustomersService.deleteCustomer(id, req.user!.id);
      return res.status(200).json({
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
}
