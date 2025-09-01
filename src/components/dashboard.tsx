"use client";

import { useState, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { analyzeAndRecommendCardPayments, AnalyzeAndRecommendCardPaymentsOutput } from "@/ai/flows/analyze-and-recommend-card-payments";
import { recommendExtraExpenseDate } from "@/ai/flows/recommend-extra-expense-date";
import type { RecommendExtraExpenseDateOutput } from "@/ai/schemas";
import type { Card, Expense, CardType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card as UICard, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Logo } from "@/components/icons";
import {
  DollarSign,
  CreditCard,
  Plus,
  Trash2,
  Sparkles,
  ArrowRight,
  PiggyBank,
  Wallet,
  Landmark,
  ShoppingCart,
  Repeat,
  Car,
  LoaderCircle,
  Info,
  CalendarDays,
  MoreVertical,
  ArrowLeftRight,
  Phone,
  Wifi,
  HandCoins,
  HelpCircle,
  MessageSquareHeart,
  Save,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from "date-fns";


const cardSchema = z.object({
  name: z.string().min(1, "El nombre es requerido."),
  type: z.enum(['credit', 'debit']),
  limit: z.coerce.number().optional(),
  dueDate: z.string().optional(),
  balance: z.coerce.number().min(0, "El saldo debe ser un número positivo."),
}).refine(data => {
    if (data.type === 'credit') {
        return data.limit !== undefined && data.limit > 0 && data.dueDate && /^(0[1-9]|1[0-2])\/\d{2}$/.test(data.dueDate);
    }
    return true;
}, {
    message: "Para tarjetas de crédito, el límite y la fecha de corte (MM/AA) son requeridos.",
    path: ['limit']
});

const expenseCategories = ["Suscripción", "Supermercado", "Transporte", "Celular", "Wifi", "Préstamo"];

const expenseSchema = z.object({
  category: z.string().min(1, "La categoría es requerida."),
  description: z.string().min(1, "La descripción es requerida."),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
  paymentDate: z.date({
    required_error: "La fecha de pago es requerida.",
  }),
  cardId: z.string().min(1, "Debes seleccionar una tarjeta."),
  recurrence: z.enum(['unique', 'bi-weekly', 'monthly']),
});

const extraExpenseSchema = z.object({
  description: z.string().min(1, "La descripción es requerida."),
  amount: z.coerce.number().min(0.01, "El monto debe ser mayor a cero."),
});

const getCategoryIcon = (category: string) => {
  const lowerCategory = category.toLowerCase();
  if (lowerCategory.includes("suscrip")) return <Repeat className="h-4 w-4 text-muted-foreground" />;
  if (lowerCategory.includes("supermercado")) return <ShoppingCart className="h-4 w-4 text-muted-foreground" />;
  if (lowerCategory.includes("transporte")) return <Car className="h-4 w-4 text-muted-foreground" />;
  if (lowerCategory.includes("celular")) return <Phone className="h-4 w-4 text-muted-foreground" />;
  if (lowerCategory.includes("wifi")) return <Wifi className="h-4 w-4 text-muted-foreground" />;
  if (lowerCategory.includes("préstamo")) return <HandCoins className="h-4 w-4 text-muted-foreground" />;
  return <DollarSign className="h-4 w-4 text-muted-foreground" />;
};

export default function Dashboard() {
  const { toast } = useToast();
  const [income, setIncome] = useState(0);
  const [cards, setCards] = useState<Card[]>([
    { id: crypto.randomUUID(), name: "Banco General", type: 'debit', balance: 0 },
    { id: crypto.randomUUID(), name: "Punto Pago", type: 'debit', balance: 0 },
    { id: crypto.randomUUID(), name: "Punto Pago MC", type: 'credit', limit: 2000, dueDate: "25/28", balance: 0 },
  ]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [recommendations, setRecommendations] = useState<AnalyzeAndRecommendCardPaymentsOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [planningFortnight, setPlanningFortnight] = useState<'first' | 'second'>('first');
  const [transferAmount, setTransferAmount] = useState(0);
  const [savingsBalance, setSavingsBalance] = useState(0);
  const [amountToSendToSavings, setAmountToSendToSavings] = useState(0);

  const [isExtraExpenseLoading, setIsExtraExpenseLoading] = useState(false);
  const [extraExpenseRecommendation, setExtraExpenseRecommendation] = useState<RecommendExtraExpenseDateOutput | null>(null);

  const cardForm = useForm<z.infer<typeof cardSchema>>({
    resolver: zodResolver(cardSchema),
    defaultValues: { name: "", type: "credit", limit: 0, dueDate: "", balance: 0 },
  });

  const expenseForm = useForm<z.infer<typeof expenseSchema>>({
    resolver: zodResolver(expenseSchema),
    defaultValues: { category: "", description: "", amount: 0, cardId: "", recurrence: 'unique' },
  });

  const extraExpenseForm = useForm<z.infer<typeof extraExpenseSchema>>({
    resolver: zodResolver(extraExpenseSchema),
    defaultValues: { description: "", amount: 0 },
  });

  useEffect(() => {
    const bancoGeneralCard = cards.find(c => c.name === 'Banco General');
    if (bancoGeneralCard && bancoGeneralCard.balance !== income) {
      setCards(currentCards =>
        currentCards.map(c =>
          c.id === bancoGeneralCard.id ? { ...c, balance: income } : c
        )
      );
    }
  }, [income, cards]);

  const onAddCard = (values: z.infer<typeof cardSchema>) => {
    setCards([...cards, { ...values, id: crypto.randomUUID() }]);
    cardForm.reset();
  };

  const onAddExpense = (values: z.infer<typeof expenseSchema>) => {
    const fortnight = values.paymentDate.getDate() <= 15 ? 'first' : 'second';
    setExpenses([...expenses, { ...values, id: crypto.randomUUID(), fortnight }]);
    expenseForm.reset();
  };

  const getExpensesForFortnight = (fortnight: 'first' | 'second') => {
    return expenses.filter(e => {
      if (e.recurrence === 'bi-weekly') return true;
      const expenseFortnight = e.paymentDate.getDate() <= 15 ? 'first' : 'second';
      return expenseFortnight === fortnight;
    });
  };

  const filteredExpenses = useMemo(() => getExpensesForFortnight(planningFortnight), [expenses, planningFortnight]);
  
  const totalExpensesFirstFortnight = useMemo(() => getExpensesForFortnight('first').reduce((total, exp) => total + exp.amount, 0), [expenses]);
  const totalExpensesSecondFortnight = useMemo(() => getExpensesForFortnight('second').reduce((total, exp) => total + exp.amount, 0), [expenses]);
  
  const totalMonthlyExpenses = useMemo(() => {
    const uniqueExpenses = new Set<string>();
    return expenses.reduce((total, exp) => {
      const uniqueId = exp.description + exp.amount;
      if (exp.recurrence === 'bi-weekly' && !uniqueExpenses.has(uniqueId + '_bw')) {
        uniqueExpenses.add(uniqueId + '_bw');
        return total + exp.amount * 2;
      }
      if ((exp.recurrence === 'monthly' || exp.recurrence === 'unique') && !uniqueExpenses.has(uniqueId)) {
        uniqueExpenses.add(uniqueId);
        return total + exp.amount;
      }
      return total;
    }, 0);
  }, [expenses]);
  
  const monthlyIncome = income * 2;
  const leftoverFirstFortnight = income - totalExpensesFirstFortnight;
  const leftoverSecondFortnight = income - totalExpensesSecondFortnight;
  const totalLeftover = monthlyIncome - totalMonthlyExpenses;

  const expensesByCard = useMemo(() => {
    const expensesToConsider = getExpensesForFortnight(planningFortnight);
    return cards.reduce((acc, card) => {
        const cardExpenses = expensesToConsider.filter(e => e.cardId === card.id);
        const total = cardExpenses.reduce((sum, exp) => sum + exp.amount, 0);
        acc[card.id] = { expenses: cardExpenses, total };
        return acc;
    }, {} as Record<string, { expenses: Expense[]; total: number }>);
  }, [cards, expenses, planningFortnight]);

  const puntoPagoDebitTransferAmount = useMemo(() => {
    const puntoPagoCreditCard = cards.find(c => c.name === 'Punto Pago MC' && c.type === 'credit');
    if (!puntoPagoCreditCard) return 0;
    return (expensesByCard[puntoPagoCreditCard.id] || { total: 0 }).total;
  }, [cards, expensesByCard]);

  const handleTransfer = () => {
    const fromAccount = cards.find(c => c.name === "Banco General");
    const toAccount = cards.find(c => c.name === "Punto Pago");

    if (!fromAccount || !toAccount) {
      toast({ variant: "destructive", title: "Error", description: "No se encontraron las cuentas para la transferencia." });
      return;
    }
    if (transferAmount <= 0) {
      toast({ variant: "destructive", title: "Error", description: "El monto a transferir debe ser mayor a cero." });
      return;
    }
    if (fromAccount.balance < transferAmount) {
      toast({ variant: "destructive", title: "Error", description: "Saldo insuficiente en Banco General." });
      return;
    }

    setCards(cards.map(card => {
      if (card.id === fromAccount.id) {
        return { ...card, balance: card.balance - transferAmount };
      }
      if (card.id === toAccount.id) {
        return { ...card, balance: card.balance + transferAmount };
      }
      return card;
    }));

    toast({ title: "Transferencia Exitosa", description: `${formatCurrency(transferAmount)} transferidos a Punto Pago.` });
    setTransferAmount(0);
  };
  
  const handleSendToSavings = () => {
    if (amountToSendToSavings <= 0) {
      toast({ variant: "destructive", title: "Error", description: "El monto a ahorrar debe ser mayor a cero." });
      return;
    }
    if (totalLeftover < amountToSendToSavings) {
      toast({ variant: "destructive", title: "Error", description: "El monto a ahorrar no puede ser mayor que el sobrante total." });
      return;
    }

    setSavingsBalance(current => current + amountToSendToSavings);
    
    // This is a simplification. In a real app, you'd want to decide where this money is coming from.
    // For now, we just update the savings balance and assume the user manages the real-world transfer.
    // We could, for example, deduct it from Banco General's balance if that's where the leftover resides.
    
    toast({ title: "¡Ahorro Exitoso!", description: `${formatCurrency(amountToSendToSavings)} enviados a tu cuenta de ahorros.` });
    setAmountToSendToSavings(0);
  };

  const handleAnalysis = async () => {
    if (income <= 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Por favor, ingresa un ingreso quincenal válido.",
      });
      return;
    }
    
    setIsLoading(true);
    setRecommendations(null);
    try {
      const creditCardsForAnalysis = cards.filter(c => c.type === 'credit').map(cc => {
        const cardExpensesTotal = expenses.filter(e => {
            if (e.cardId !== cc.id) return false;
            return true; 
        }).reduce((sum, exp) => {
            if (exp.recurrence === 'bi-weekly') return sum + exp.amount * 2;
            return sum + exp.amount;
        }, 0);
        return {
          name: cc.name,
          limit: cc.limit!,
          dueDate: cc.dueDate!,
          balance: cc.balance + cardExpensesTotal
        };
      });
      
      const expensesForAnalysis = getExpensesForFortnight(planningFortnight).map(({category, amount}) => ({category, amount}));

      const result = await analyzeAndRecommendCardPayments({ income, cards: creditCardsForAnalysis, expenses: expensesForAnalysis });
      setRecommendations(result);
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Error en el Análisis",
        description: "No se pudo generar la recomendación. Inténtalo de nuevo.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExtraExpenseAnalysis = async (values: z.infer<typeof extraExpenseSchema>) => {
    if (income <= 0) {
      toast({ variant: "destructive", title: "Error", description: "Por favor, ingresa un ingreso quincenal válido." });
      return;
    }

    setIsExtraExpenseLoading(true);
    setExtraExpenseRecommendation(null);
    try {
      const inputForAnalysis = {
        income,
        cards: cards.map(c => ({ name: c.name, type: c.type, balance: c.balance, limit: c.limit })),
        expenses: expenses.map(e => ({
          category: e.category,
          amount: e.amount,
          paymentDate: e.paymentDate.toISOString(),
          recurrence: e.recurrence
        })),
        extraExpense: {
          description: values.description,
          amount: values.amount,
        },
        currentDate: new Date().toISOString(),
      };
      const result = await recommendExtraExpenseDate(inputForAnalysis);
      setExtraExpenseRecommendation(result);
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Error en la Consulta",
        description: "No se pudo generar la recomendación. Inténtalo de nuevo.",
      });
    } finally {
      setIsExtraExpenseLoading(false);
    }
  };
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  const cardType = cardForm.watch('type');

  return (
    <div className="container mx-auto p-4 md:p-8 bg-background font-body">
      <header className="flex items-center gap-4 mb-8">
        <Logo className="h-10 w-10"/>
        <div>
          <h1 className="text-3xl font-bold font-headline text-foreground">Mis Finanzas al Día</h1>
          <p className="text-muted-foreground">Tu planificador de gastos personal para tomar el control.</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid md:grid-cols-3 gap-6">
            <UICard>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><DollarSign /> Ingreso Quincenal</CardTitle>
                <CardDescription>Este monto se deposita en tu cuenta de Banco General (Débito).</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                   <Input
                      type="number"
                      placeholder="Ej: 250"
                      value={income > 0 ? income : ""}
                      onChange={(e) => setIncome(Number(e.target.value))}
                      className="text-lg"
                   />
                </div>
              </CardContent>
            </UICard>
            <UICard>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Wallet /> Resumen Mensual</CardTitle>
                    <CardDescription>Tu balance general del mes.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between"><span>Ingreso Total:</span> <span className="font-medium">{formatCurrency(monthlyIncome)}</span></div>
                    <div className="flex justify-between"><span>Gastos Totales:</span> <span className="font-medium text-destructive">{formatCurrency(totalMonthlyExpenses)}</span></div>
                    <hr/>
                    <div className="flex justify-between"><span>Sobrante 1ra Quincena:</span> <span className="font-medium text-primary">{formatCurrency(leftoverFirstFortnight)}</span></div>
                    <div className="flex justify-between"><span>Sobrante 2da Quincena:</span> <span className="font-medium text-primary">{formatCurrency(leftoverSecondFortnight)}</span></div>
                    <div className="flex justify-between font-bold text-base"><span>Sobrante Total:</span> <span className="text-primary">{formatCurrency(totalLeftover)}</span></div>
                    <hr/>
                    <div className="space-y-1 pt-1">
                      <p className="font-semibold text-base flex justify-between items-center">
                        <span>A transferir a Punto Pago ({planningFortnight === 'first' ? '1ra' : '2da'} Q.):</span>
                        <span className="text-accent-foreground font-bold">{formatCurrency(puntoPagoDebitTransferAmount)}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">Para cubrir los gastos de la quincena en la tarjeta de débito.</p>
                    </div>
                </CardContent>
            </UICard>
            <UICard>
              <CardHeader>
                  <CardTitle className="flex items-center gap-2"><PiggyBank /> Cuenta de Ahorros</CardTitle>
                  <CardDescription>Tu fondo para metas y emergencias.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                  <div>
                      <Label>Saldo Actual</Label>
                      <div className="text-2xl font-bold text-primary">{formatCurrency(savingsBalance)}</div>
                  </div>
                   <div className="space-y-2">
                      <Label htmlFor="savingsAmount">Monto Inicial</Label>
                      <div className="flex items-center gap-2">
                        <Input 
                          id="savingsAmount"
                          type="number" 
                          placeholder="Monto actual"
                          onChange={(e) => setSavingsBalance(Number(e.target.value))}
                          // Only show placeholder if balance is 0 to allow editing
                          value={savingsBalance > 0 ? savingsBalance : ""}
                        />
                      </div>
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="sendToSavings">Enviar del Sobrante</Label>
                      <div className="flex items-center gap-2">
                        <Input 
                          id="sendToSavings"
                          type="number" 
                          placeholder="Ej: 50.00"
                          value={amountToSendToSavings > 0 ? amountToSendToSavings : ""} 
                          onChange={(e) => setAmountToSendToSavings(Number(e.target.value))}
                        />
                        <Button onClick={handleSendToSavings} size="sm"><Save className="h-4 w-4 mr-1"/>Ahorrar</Button>
                      </div>
                  </div>
              </CardContent>
          </UICard>
          </div>

          <UICard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CreditCard /> Cuentas y Tarjetas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                {cards.map((card) => {
                  const cardExpensesForFortnight = (expensesByCard[card.id] || { total: 0 }).total;
                  
                  let finalBalance: number;
                  if (card.type === 'debit') {
                    finalBalance = card.balance - cardExpensesForFortnight;
                  } else {
                    const totalCardExpenses = expenses
                      .filter(e => e.cardId === card.id)
                      .reduce((sum, exp) => {
                         if (exp.recurrence === 'bi-weekly') return sum + exp.amount * 2;
                        return sum + exp.amount;
                      }, 0);
                    finalBalance = card.balance + totalCardExpenses;
                  }

                  return (
                    <div key={card.id} className="flex items-center justify-between p-3 rounded-md border bg-card">
                      <div className="flex items-center gap-3">
                        {card.type === 'credit' ? <CreditCard className="h-6 w-6 text-muted-foreground" /> : <Landmark className="h-6 w-6 text-muted-foreground" />}
                        <div className="flex-1">
                          <p className="font-bold text-base">{card.name}</p>
                          <div className="text-sm text-muted-foreground">
                            {card.type === 'credit' ? (
                                <span>Límite: {formatCurrency(card.limit ?? 0)} | Saldo Inicial: {formatCurrency(card.balance)}</span>
                            ) : (
                                <span>Saldo Actual: {formatCurrency(card.balance)}</span>
                            )}
                            <span className="mx-2">|</span>
                            <span>Gastos (Quincena): <span className="font-medium text-destructive">{formatCurrency(cardExpensesForFortnight)}</span></span>
                          </div>
                           <p className="font-semibold text-md mt-1">
                            {card.type === 'credit' ? 'Nuevo Saldo (Total): ' : 'Queda (Quincena): '}
                            <span className={finalBalance >= 0 ? 'text-primary' : 'text-destructive'}>
                              {formatCurrency(finalBalance)}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {card.name === "Banco General" && (
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline" size="sm"><ArrowLeftRight className="h-4 w-4 mr-1"/>Transferir</Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto">
                              <div className="space-y-2">
                                <Label htmlFor="transferAmount">Monto a transferir a Punto Pago</Label>
                                <div className="flex items-center gap-2">
                                  <Input 
                                    id="transferAmount"
                                    type="number" 
                                    value={transferAmount > 0 ? transferAmount : ""} 
                                    onChange={(e) => setTransferAmount(Number(e.target.value))}
                                    placeholder="0.00"
                                  />
                                  <Button onClick={handleTransfer}>Enviar</Button>
                                </div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onClick={() => setCards(cards.filter(c => c.id !== card.id))} className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  );
                })}
              </div>
              <Form {...cardForm}>
                <form onSubmit={cardForm.handleSubmit(onAddCard)} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2 items-start pt-4 border-t">
                  <FormField control={cardForm.control} name="name" render={({ field }) => ( <FormItem><FormControl><Input placeholder="Nombre" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <FormField control={cardForm.control} name="type" render={({ field }) => ( 
                    <FormItem>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                                <SelectTrigger><SelectValue placeholder="Tipo" /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="credit">Crédito</SelectItem>
                                <SelectItem value="debit">Débito</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem> 
                  )} />
                   {cardType === 'credit' && (
                    <>
                        <FormField control={cardForm.control} name="limit" render={({ field }) => ( <FormItem><FormControl><Input type="number" placeholder="Límite" {...field} /></FormControl><FormMessage /></FormItem> )} />
                        <FormField control={cardForm.control} name="dueDate" render={({ field }) => ( <FormItem><FormControl><Input placeholder="Corte MM/AA" {...field} /></FormControl><FormMessage /></FormItem> )} />
                    </>
                   )}
                  <FormField control={cardForm.control} name="balance" render={({ field }) => ( <FormItem><FormControl><Input type="number" placeholder="Saldo Inicial" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <Button type="submit" className="w-full sm:col-span-2 md:col-span-1"><Plus className="mr-2 h-4 w-4" /> Añadir</Button>
                </form>
              </Form>
            </CardContent>
          </UICard>

          <UICard>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                    <CardTitle className="flex items-center gap-2"><ShoppingCart /> Gastos de la Quincena</CardTitle>
                    <RadioGroup
                        defaultValue="first"
                        value={planningFortnight}
                        onValueChange={(value: 'first' | 'second') => setPlanningFortnight(value)}
                        className="flex items-center gap-4 mt-2"
                    >
                        <div className="flex items-center space-x-2">
                        <RadioGroupItem value="first" id="q1" />
                        <Label htmlFor="q1">Primera Quincena</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                        <RadioGroupItem value="second" id="q2" />
                        <Label htmlFor="q2">Segunda Quincena</Label>
                        </div>
                    </RadioGroup>
                </div>
                <div className="text-right">
                    <p className="text-sm text-muted-foreground">Total de Gastos ({planningFortnight === 'first' ? '1ra' : '2da'} Quincena)</p>
                    <p className="font-bold text-lg text-destructive">{formatCurrency(planningFortnight === 'first' ? totalExpensesFirstFortnight : totalExpensesSecondFortnight)}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="space-y-2">
                {filteredExpenses.map((expense) => (
                  <div key={expense.id} className="flex items-center justify-between p-2 rounded-md border">
                    <div className="flex items-center gap-3">
                       {getCategoryIcon(expense.category)}
                      <div>
                        <p className="font-medium">{expense.description} <span className="text-muted-foreground text-xs">({expense.category})</span></p>
                        <p className="text-sm text-muted-foreground">
                            {formatCurrency(expense.amount)} en {cards.find(c => c.id === expense.cardId)?.name}
                            <span className="ml-2 inline-flex items-center gap-1 text-xs">
                                <CalendarDays className="h-3 w-3" /> {format(expense.paymentDate, "dd/MM/yyyy")}
                            </span>
                             <span className="ml-2 text-xs font-semibold">
                                ({expense.recurrence === 'bi-weekly' ? 'Quincenal' : (expense.recurrence === 'monthly' ? 'Mensual' : 'Único')})
                            </span>
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setExpenses(expenses.filter(e => e.id !== expense.id))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Form {...expenseForm}>
                <form onSubmit={expenseForm.handleSubmit(onAddExpense)} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-start pt-4 border-t">
                  <FormField control={expenseForm.control} name="description" render={({ field }) => ( <FormItem className="lg:col-span-2"><FormControl><Input placeholder="Descripción del gasto" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <FormField
                    control={expenseForm.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger><SelectValue placeholder="Categoría" /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {expenseCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField control={expenseForm.control} name="amount" render={({ field }) => ( <FormItem><FormControl><Input type="number" placeholder="Monto" {...field} /></FormControl><FormMessage /></FormItem> )} />
                  <FormField
                    control={expenseForm.control}
                    name="paymentDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant={"outline"}
                                className={cn(
                                  "pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? (
                                  format(field.value, "dd/MM/yyyy")
                                ) : (
                                  <span>Fecha de pago</span>
                                )}
                                <CalendarDays className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              initialFocus
                              disabled={(date) => date < new Date("1900-01-01")}
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField control={expenseForm.control} name="cardId" render={({ field }) => ( 
                    <FormItem>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                                <SelectTrigger><SelectValue placeholder="Asignar a tarjeta" /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {cards.map(card => (
                                    <SelectItem key={card.id} value={card.id}>{card.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem> 
                  )} />
                   <FormField
                    control={expenseForm.control}
                    name="recurrence"
                    render={({ field }) => (
                      <FormItem>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Recurrencia" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="unique">Única Vez</SelectItem>
                            <SelectItem value="bi-weekly">Quincenal</SelectItem>
                            <SelectItem value="monthly">Mensual</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full md:col-span-3 lg:col-span-6"><Plus className="mr-2 h-4 w-4" /> Añadir Gasto</Button>
                </form>
              </Form>
            </CardContent>
          </UICard>
        </div>

        <div className="lg:col-span-1 space-y-6">
          <Button onClick={handleAnalysis} disabled={isLoading} size="lg" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-lg shadow-lg">
            {isLoading ? <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> : <Sparkles className="mr-2 h-5 w-5" />}
            Generar Plan de Pagos
          </Button>
          <UICard>
            <CardHeader>
              <CardTitle>Recomendaciones de Pago</CardTitle>
              <CardDescription>Análisis IA para optimizar tus pagos de la quincena.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoading && (
                <div className="space-y-4">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              )}
              {recommendations?.recommendations.map((rec, index) => (
                <div key={index} className="flex items-center gap-4 p-3 rounded-lg border">
                    <div className="bg-primary/10 p-3 rounded-full">
                        <ArrowRight className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-lg">{rec.cardName}</span>
                            <span className="font-bold text-lg text-primary">{formatCurrency(rec.transferAmount)}</span>
                        </div>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          {rec.reason}
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-5 w-5"><Info className="h-3 w-3"/></Button>
                            </PopoverTrigger>
                            <PopoverContent className="text-sm">{rec.reason}</PopoverContent>
                          </Popover>
                        </p>
                    </div>
                </div>
              ))}
              {recommendations && (
                <UICard className="bg-accent/20 border-accent">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-lg font-bold text-accent-foreground flex items-center gap-2"><PiggyBank /> Disponible</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-4xl font-bold text-accent-foreground">
                      {formatCurrency(recommendations.availableForSpending)}
                    </div>
                    <p className="text-xs text-accent-foreground/80 mt-1">
                      Para gastos personales o para enviar a tu cuenta de ahorros.
                    </p>
                  </CardContent>
                </UICard>
              )}
               {!isLoading && !recommendations && (
                <div className="text-center text-muted-foreground py-10">
                  <p>Haz clic en "Generar Plan" para ver tus recomendaciones personalizadas para esta quincena.</p>
                </div>
              )}
            </CardContent>
          </UICard>
          <UICard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><HelpCircle/>Consulta de Gasto Extra</CardTitle>
              <CardDescription>Pregúntale a la IA cuál es el mejor momento para un gasto no planificado.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...extraExpenseForm}>
                <form onSubmit={extraExpenseForm.handleSubmit(handleExtraExpenseAnalysis)} className="space-y-4">
                  <FormField
                    control={extraExpenseForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Descripción del Gasto</FormLabel>
                        <FormControl>
                          <Input placeholder="Ej: Zapatillas nuevas" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={extraExpenseForm.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Monto</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="120.00" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" disabled={isExtraExpenseLoading} className="w-full">
                    {isExtraExpenseLoading ? <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> : <Sparkles className="mr-2 h-5 w-5" />}
                    Obtener Recomendación
                  </Button>
                </form>
              </Form>
              {isExtraExpenseLoading && (
                  <div className="space-y-2 mt-4">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-12 w-full" />
                  </div>
              )}
              {extraExpenseRecommendation && (
                <div className="mt-4 p-4 rounded-lg bg-primary/10 border border-primary/20">
                  <p className="font-bold text-primary flex items-center gap-2"><MessageSquareHeart/> Recomendación IA</p>
                  <p className="font-semibold text-lg mt-2">Realizar compra: {extraExpenseRecommendation.recommendedDate}</p>
                  <p className="text-sm text-muted-foreground mt-1">{extraExpenseRecommendation.reason}</p>
                </div>
              )}
            </CardContent>
          </UICard>
        </div>
      </div>
    </div>
  );
}

    