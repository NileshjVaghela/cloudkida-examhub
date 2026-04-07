import { DynamoDBClient, GetItemCommand, PutItemCommand, UpdateItemCommand, QueryCommand, ScanCommand, DeleteItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { v4 as uuidv4 } from 'uuid';
import { Coupon, CreateCouponDTO, CouponFilters } from '../models/Coupon';

const TABLE_NAME = process.env.COUPONS_TABLE || 'mcq-coupons';
const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });

export class CouponRepository {
  async create(data: CreateCouponDTO): Promise<Coupon> {
    const coupon: Coupon = {
      couponId: uuidv4(),
      examId: data.examId,
      examTitle: data.examTitle,
      userEmail: data.userEmail.toLowerCase(),
      userName: data.userName,
      validFrom: data.validFrom,
      validUntil: data.validUntil,
      maxAttempts: 1,
      attemptsUsed: 0,
      status: 'pending',
      responsiblePersons: data.responsiblePersons,
      createdBy: data.createdBy,
      createdAt: new Date().toISOString(),
      resultApproved: false,
      resultEmailSent: false,
      batchName: data.batchName,
      instructions: data.instructions,
      ttl: Math.floor(new Date(data.validUntil).getTime() / 1000) + 90 * 24 * 3600,
    };

    await dynamo.send(new PutItemCommand({
      TableName: TABLE_NAME,
      Item: marshall(coupon, { removeUndefinedValues: true }),
    }));

    return coupon;
  }

  async findById(couponId: string): Promise<Coupon | null> {
    const result = await dynamo.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: marshall({ couponId }),
    }));
    return result.Item ? unmarshall(result.Item) as Coupon : null;
  }

  async findByEmail(userEmail: string): Promise<Coupon[]> {
    const result = await dynamo.send(new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: 'userEmail-index',
      KeyConditionExpression: 'userEmail = :email',
      ExpressionAttributeValues: marshall({ ':email': userEmail.toLowerCase() }),
    }));
    return (result.Items || []).map(i => unmarshall(i) as Coupon);
  }

  async list(filters: CouponFilters): Promise<{ coupons: Coupon[]; total: number }> {
    const filterExprs: string[] = [];
    const exprValues: Record<string, any> = {};
    const exprNames: Record<string, string> = {};

    if (filters.status) {
      filterExprs.push('#s = :status');
      exprNames['#s'] = 'status';
      exprValues[':status'] = filters.status;
    }
    if (filters.examId) {
      filterExprs.push('examId = :examId');
      exprValues[':examId'] = filters.examId;
    }
    if (filters.batchName) {
      filterExprs.push('batchName = :batchName');
      exprValues[':batchName'] = filters.batchName;
    }

    const params: any = { TableName: TABLE_NAME };
    if (filterExprs.length) {
      params.FilterExpression = filterExprs.join(' AND ');
      params.ExpressionAttributeValues = marshall(exprValues);
      if (Object.keys(exprNames).length) params.ExpressionAttributeNames = exprNames;
    }

    const result = await dynamo.send(new ScanCommand(params));
    const all = (result.Items || []).map(i => unmarshall(i) as Coupon);
    all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const start = (page - 1) * limit;

    return { coupons: all.slice(start, start + limit), total: all.length };
  }

  async update(couponId: string, updates: Partial<Coupon>): Promise<Coupon | null> {
    const fields = Object.entries(updates).filter(([k]) => k !== 'couponId');
    if (!fields.length) return this.findById(couponId);

    const setExprs = fields.map(([, ], i) => `#f${i} = :v${i}`);
    const exprNames = Object.fromEntries(fields.map(([k], i) => [`#f${i}`, k]));
    const exprValues = Object.fromEntries(fields.map(([, v], i) => [`:v${i}`, v]));

    await dynamo.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: marshall({ couponId }),
      UpdateExpression: `SET ${setExprs.join(', ')}`,
      ExpressionAttributeNames: exprNames,
      ExpressionAttributeValues: marshall(exprValues, { removeUndefinedValues: true }),
    }));

    return this.findById(couponId);
  }

  async delete(couponId: string): Promise<void> {
    await dynamo.send(new DeleteItemCommand({
      TableName: TABLE_NAME,
      Key: marshall({ couponId }),
    }));
  }

  async findByBatch(batchName: string): Promise<Coupon[]> {
    const result = await dynamo.send(new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: 'batchName = :b',
      ExpressionAttributeValues: marshall({ ':b': batchName }),
    }));
    return (result.Items || []).map(i => unmarshall(i) as Coupon);
  }
}

export const couponRepository = new CouponRepository();
