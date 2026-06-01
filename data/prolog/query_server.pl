%% query_server.pl — persistent query server for the EV dashboard

%% implements a persistent Prolog query server
%% Reads Prolog goals from stdin
%% stdin is stream which prolog interpreter reads input

sentinel :- format("__PROLOG_END__~n"), flush_output.

serve :-
    catch(read_term(Goal, []), _, (sentinel, serve)),
    ( Goal == end_of_file -> halt
    ; ( catch(call(Goal), _, true) -> true ; true ),
      sentinel,
      serve
    ).

:- serve.
