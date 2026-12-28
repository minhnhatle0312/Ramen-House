import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:flutter/material.dart';

void main()=>runApp(MaterialApp(title:'NhatLee',theme:ThemeData(colorSchemeSeed:const Color(0xff164d42),useMaterial3:true),home:const Menu()));
class Menu extends StatefulWidget{
 const Menu({super.key});
 @override State<Menu> createState()=>_MenuState();
}
class _MenuState extends State<Menu>{
 final root=Uri.parse(const String.fromEnvironment('RESTAURANT',defaultValue:'https://localhost'));
 final client=HttpClient()..connectionTimeout=const Duration(seconds:12);
 final name=TextEditingController(), phone=TextEditingController(), code=TextEditingController();
 final Map<String,int> bag={};
 List<dynamic> dishes=[];
 String message='',pending='',signature='';
 bool busy=false;
 int page=0,minutes=45;
 @override void initState(){super.initState();refresh();}
 @override void dispose(){client.close(force:true);name.dispose();phone.dispose();code.dispose();super.dispose();}
 Future<Map<String,dynamic>> api(String path,[Map<String,dynamic>? data])async{
 if(root.scheme!='https')throw Exception('Cần địa chỉ HTTPS của cơ sở.');
 final req=await client.openUrl(data==null?'GET':'POST',root.resolve('/api/v1/$path'));
 req.followRedirects=false;
 if(data!=null){req.headers.contentType=ContentType.json;req.headers.set('Origin',root.origin);req.write(jsonEncode(data));}
 final response=await req.close().timeout(const Duration(seconds:20));
 final body=jsonDecode(await utf8.decoder.bind(response).join());
 if(response.statusCode>=300)throw Exception(body['error']?['message']??'Không thể xử lý.');
 return body as Map<String,dynamic>;
 }
 Future<void> run(Future<void> Function() work)async{
 if(busy)return;
 setState((){busy=true;message='';});
 try{await work();}catch(e){message=e is SocketException?'Chưa kết nối được quán.':e.toString();}
 finally{if(mounted)setState((){busy=false;});}
 }
 Future<void> refresh()=>run(()async{dishes=(await api('public/menu'))['dishes'];bag.clear();});
 int qty(dynamic d)=>bag[d['id']]??0;
 int price(dynamic d)=>int.parse(d['price'].toString());
 Future<void> send()=>run(()async{
 final items=[for(final d in dishes)if(qty(d)>0){'dishId':d['id'],'quantity':qty(d),'acceptedUnitPrice':price(d),'optionIds':[]}];
 if(items.isEmpty||name.text.trim().isEmpty||phone.text.isEmpty)throw Exception('Chọn món và điền tên, điện thoại.');
 final input=jsonEncode([name.text,phone.text,minutes,items]);
 if(input!=signature){signature=input;final r=Random.secure();pending=List.generate(24,(_)=>r.nextInt(256).toRadixString(16).padLeft(2,'0')).join();}
 final result=await api('customers/experience/pickup',{'code':pending,'name':name.text.trim(),'phone':phone.text.trim(),'lines':items,'pickup':DateTime.now().toUtc().add(Duration(minutes:minutes)).toIso8601String()});
 if(!mounted)return;
 code.text=pending;signature='';bag.clear();page=2;message='Đã gửi đơn #${result['number']}. Lưu mã riêng trước khi đóng ứng dụng.';
 });
 Future<void> track()=>run(()async{
 final r=await api('customers/experience/tracking',{'code':code.text.trim()});
 final state={'waiting':'Chờ xác nhận','accepted':'Đã nhận','declined':'Từ chối','completed':'Đã hoàn thành','cancelled':'Đã hủy'}[r['status']];
 message='#${r['number']} · $state · ${r['total']} đ · Sẵn sàng ${r['ready']} phần · ${r['reason']}';
 });
 @override Widget build(BuildContext context){
 final total=dishes.fold<int>(0,(n,d)=>n+qty(d)*price(d));
 return Scaffold(appBar:AppBar(title:const Text('NhatLee · Mang đi'),actions:[IconButton(onPressed:busy?null:refresh,icon:const Icon(Icons.refresh),tooltip:'Tải lại và xóa giỏ')]),
 bottomNavigationBar:NavigationBar(selectedIndex:page,onDestinationSelected:(v)=>setState((){page=v;}),destinations:const [NavigationDestination(icon:Icon(Icons.ramen_dining),label:'Thực đơn'),NavigationDestination(icon:Icon(Icons.shopping_bag),label:'Giỏ'),NavigationDestination(icon:Icon(Icons.receipt),label:'Tra cứu')]),
 body:SafeArea(child:ListView(padding:const EdgeInsets.all(18),children:[
 if(busy)const LinearProgressIndicator(),if(message.isNotEmpty)SelectableText(message),
 if(page==0)for(final d in dishes)Card(child:ListTile(title:Text(d['name']),subtitle:Text("${d['price']} đ · ${d['allergens']??''}"),trailing:d['available']==true?Row(mainAxisSize:MainAxisSize.min,children:[IconButton(onPressed:qty(d)==0||busy?null:()=>setState((){bag[d['id']]=qty(d)-1;}),icon:const Icon(Icons.remove)),Text('${qty(d)}'),IconButton(onPressed:busy||qty(d)>=50?null:()=>setState((){bag[d['id']]=qty(d)+1;}),icon:const Icon(Icons.add))]):const Text('Tạm hết'))),
 if(page==1)...[for(final d in dishes)if(qty(d)>0)ListTile(title:Text(d['name']),trailing:Text('${qty(d)} × ${price(d)} đ')),Text('Tạm tính $total đ · Thanh toán tại quán'),TextField(controller:name,decoration:const InputDecoration(labelText:'Tên người nhận')),TextField(controller:phone,keyboardType:TextInputType.phone,decoration:const InputDecoration(labelText:'Điện thoại')),DropdownButton<int>(value:minutes,items:[for(final m in [30,45,60,90,120])DropdownMenuItem(value:m,child:Text('Nhận sau $m phút'))],onChanged:(v)=>setState((){minutes=v!;})),FilledButton(onPressed:busy?null:send,child:const Text('Đặt mang đi'))],
 if(page==2)...[TextField(controller:code,decoration:const InputDecoration(labelText:'Mã nhận riêng')),FilledButton(onPressed:busy?null:track,child:const Text('Xem trạng thái'))]
 ])));
 }
}
